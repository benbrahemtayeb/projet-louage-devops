H='Content-Type: application/json'
B=localhost:3000
j() { python3 -c "import sys,json; d=json.load(sys.stdin); print(d$1)" 2>/dev/null; }
p() { echo "--- $1"; shift; }
code() { curl -s -o /tmp/out -w "%{http_code}" "$@"; echo " $(head -c 220 /tmp/out)"; }

p "login seed admin by email (expect 201 + token)"
R=$(curl -s -X POST $B/auth/login -H "$H" -d '{"identifier":"admin@louage.tn","password":"Louage123!"}'); echo $R | head -c 250; echo
ADMIN=$(echo $R | j "['accessToken']")
p "login passenger by phone with spaces"
R=$(curl -s -X POST $B/auth/login -H "$H" -d '{"identifier":"+216 50 222 001","password":"Louage123!"}'); echo $R | head -c 200; echo
PASS=$(echo $R | j "['accessToken']")
p "wrong password (401)"; code -X POST $B/auth/login -H "$H" -d '{"identifier":"admin@louage.tn","password":"nope"}'
p "unknown user (401 same msg)"; code -X POST $B/auth/login -H "$H" -d '{"identifier":"x@y.tn","password":"nope"}'
p "register passenger"; code -X POST $B/auth/register -H "$H" -d '{"firstName":"Test","lastName":"User","email":"Test@Mail.tn","phone":"","password":"secret123","role":"passenger"}'
p "register duplicate email (409)"; code -X POST $B/auth/register -H "$H" -d '{"firstName":"T","lastName":"U","email":"test@mail.tn","password":"secret123","role":"passenger"}'
p "register no contact (400)"; code -X POST $B/auth/register -H "$H" -d '{"firstName":"T","lastName":"U","email":"","phone":"","password":"secret123","role":"passenger"}'
p "register short pwd (400)"; code -X POST $B/auth/register -H "$H" -d '{"firstName":"T","lastName":"U","email":"a@b.tn","password":"123","role":"passenger"}'
p "register role admin forbidden (400)"; code -X POST $B/auth/register -H "$H" -d '{"firstName":"T","lastName":"U","email":"a@b.tn","password":"secret123","role":"admin"}'
p "register driver missing license (400)"; code -X POST $B/auth/register -H "$H" -d '{"firstName":"D","lastName":"R","email":"d@b.tn","password":"secret123","role":"driver"}'
p "register driver ok"; code -X POST $B/auth/register -H "$H" -d '{"firstName":"Nabil","lastName":"Hamdi","email":"nabil@b.tn","password":"secret123","role":"driver","licenseNumber":"TN-LIC-999","plate":"209 tun 1148","model":"Kia"}'
p "register driver dup plate (409)"; code -X POST $B/auth/register -H "$H" -d '{"firstName":"D","lastName":"R","email":"d2@b.tn","password":"secret123","role":"driver","licenseNumber":"TN-LIC-998","plate":"209 TUN 1148"}'

p "GET /users/me no token (401)"; code $B/users/me
p "GET /users/me passenger"; code $B/users/me -H "Authorization: Bearer $PASS"
p "PATCH me (change name)"; code -X PATCH $B/users/me -H "Authorization: Bearer $PASS" -H "$H" -d '{"firstName":"Amélie"}'
p "PATCH me email clash (409)"; code -X PATCH $B/users/me -H "Authorization: Bearer $PASS" -H "$H" -d '{"email":"admin@louage.tn"}'
p "change password wrong current (401)"; code -X PATCH $B/users/me/password -H "Authorization: Bearer $PASS" -H "$H" -d '{"currentPassword":"bad","newPassword":"newpass123"}'

p "passenger on admin route (403)"; code $B/admin/users -H "Authorization: Bearer $PASS"
p "passenger POST station (403)"; code -X POST $B/stations -H "Authorization: Bearer $PASS" -H "$H" -d '{"name":"X","city":"Y","latitude":36,"longitude":10}'
p "anon POST station (401)"; code -X POST $B/stations -H "$H" -d '{"name":"X","city":"Y","latitude":36,"longitude":10}'
p "admin POST station ok"; code -X POST $B/stations -H "Authorization: Bearer $ADMIN" -H "$H" -d '{"name":"Station Test","city":"Gafsa","latitude":34.42,"longitude":8.78}'
p "admin POST station bad lat (400)"; code -X POST $B/stations -H "Authorization: Bearer $ADMIN" -H "$H" -d '{"name":"Station Z","city":"Gafsa","latitude":999,"longitude":8.78}'
p "admin POST station duplicate name (409)"; code -X POST $B/stations -H "Authorization: Bearer $ADMIN" -H "$H" -d '{"name":"Station Test","city":"Gafsa","latitude":34.42,"longitude":8.78}'
p "admin DELETE station used by routes (409)"; code -X DELETE $B/stations/1 -H "Authorization: Bearer $ADMIN"
p "admin DELETE new station ok"; ID=$(curl -s $B/stations | python3 -c "import sys,json; print([s['id'] for s in json.load(sys.stdin) if s['name']=='Station Test'][0])"); code -X DELETE $B/stations/$ID -H "Authorization: Bearer $ADMIN"

p "admin list pending drivers"; code "$B/admin/drivers?status=pending" -H "Authorization: Bearer $ADMIN"
NID=$(curl -s "$B/admin/drivers?status=pending" -H "Authorization: Bearer $ADMIN" | python3 -c "import sys,json; print([d['id'] for d in json.load(sys.stdin) if d['licenseNumber']=='TN-LIC-999'][0])")
p "approve new driver"; code -X PATCH $B/admin/drivers/$NID/status -H "Authorization: Bearer $ADMIN" -H "$H" -d '{"status":"approved"}'
p "vehicle of new driver active?"; curl -s $B/vehicles -H "Authorization: Bearer $ADMIN" | python3 -c "import sys,json; print([ (v['plate'],v['status']) for v in json.load(sys.stdin) if v['driverId']==$NID])"
p "driver list own vehicles"; DT=$(curl -s -X POST $B/auth/login -H "$H" -d '{"identifier":"nabil@b.tn","password":"secret123"}' | j "['accessToken']"); code $B/vehicles -H "Authorization: Bearer $DT"
p "driver tries admin (403)"; code $B/admin/drivers -H "Authorization: Bearer $DT"

p "admin create manager"; code -X POST $B/admin/users -H "Authorization: Bearer $ADMIN" -H "$H" -d '{"firstName":"Man","lastName":"Ager","email":"mgr@louage.tn","password":"secret123","role":"manager","stationId":1}'
p "admin create manager w/o station (400)"; code -X POST $B/admin/users -H "Authorization: Bearer $ADMIN" -H "$H" -d '{"firstName":"Man","lastName":"Ager","email":"mgr2@louage.tn","password":"secret123","role":"manager"}'
p "admin suspend passenger 16"; code -X PATCH $B/admin/users/16/active -H "Authorization: Bearer $ADMIN" -H "$H" -d '{"isActive":false}'
p "suspended passenger login (403)"; code -X POST $B/auth/login -H "$H" -d '{"identifier":"amel.benyoussef@mail.tn","password":"Louage123!"}'
p "admin suspend self (400)"; code -X PATCH $B/admin/users/1/active -H "Authorization: Bearer $ADMIN" -H "$H" -d '{"isActive":false}'
p "admin routes create ok"; code -X POST $B/routes -H "Authorization: Bearer $ADMIN" -H "$H" -d '{"originStationId":2,"destinationStationId":5,"distanceKm":20,"baseDurationMin":25,"fare":3}'
p "routes same origin/dest (400)"; code -X POST $B/routes -H "Authorization: Bearer $ADMIN" -H "$H" -d '{"originStationId":2,"destinationStationId":2,"distanceKm":20,"baseDurationMin":25,"fare":3}'
p "route update fare"; code -X PATCH $B/routes/1 -H "Authorization: Bearer $ADMIN" -H "$H" -d '{"fare":15}'
p "route delete used by trips (409)"; code -X DELETE $B/routes/1 -H "Authorization: Bearer $ADMIN"
p "vehicle create ok"; code -X POST $B/vehicles -H "Authorization: Bearer $ADMIN" -H "$H" -d '{"plate":"111 TUN 1111","driverId":8,"model":"Dacia"}'
p "vehicle create owner not driver (400)"; code -X POST $B/vehicles -H "Authorization: Bearer $ADMIN" -H "$H" -d '{"plate":"112 TUN 1111","driverId":16}'

p "forgot password"; R=$(curl -s -X POST $B/auth/forgot-password -H "$H" -d '{"identifier":"test@mail.tn"}'); echo $R | head -c 300; echo
TOK=$(echo $R | python3 -c "import sys,json; print(json.load(sys.stdin)['devResetLink'].split('token=')[1])")
p "forgot password unknown (same message, no link)"; code -X POST $B/auth/forgot-password -H "$H" -d '{"identifier":"ghost@x.tn"}'
p "reset bad token (400)"; code -X POST $B/auth/reset-password -H "$H" -d '{"token":"aaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaa","password":"brandnew123"}'
p "reset good token"; code -X POST $B/auth/reset-password -H "$H" -d "{\"token\":\"$TOK\",\"password\":\"brandnew123\"}"
p "reset token reuse (400)"; code -X POST $B/auth/reset-password -H "$H" -d "{\"token\":\"$TOK\",\"password\":\"another1234\"}"
p "login with new password"; code -X POST $B/auth/login -H "$H" -d '{"identifier":"test@mail.tn","password":"brandnew123"}'

p "delete account passenger 17 wrong pwd (401)"; T17=$(curl -s -X POST $B/auth/login -H "$H" -d '{"identifier":"yassine.hammami@mail.tn","password":"Louage123!"}' | j "['accessToken']"); code -X DELETE $B/users/me -H "Authorization: Bearer $T17" -H "$H" -d '{"password":"bad"}'
p "delete account passenger 17"; code -X DELETE $B/users/me -H "Authorization: Bearer $T17" -H "$H" -d '{"password":"Louage123!"}'
p "deleted account token now rejected (401)"; code $B/users/me -H "Authorization: Bearer $T17"
p "delete driver with open trips (409)"; T8=$(curl -s -X POST $B/auth/login -H "$H" -d '{"identifier":"mohamed.trabelsi@mail.tn","password":"Louage123!"}' | j "['accessToken']"); code -X DELETE $B/users/me -H "Authorization: Bearer $T8" -H "$H" -d '{"password":"Louage123!"}'
p "public trips still OK"; code $B/trips

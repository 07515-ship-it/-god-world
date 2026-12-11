const bcrypt=require('bcryptjs');
const Database=require('better-sqlite3');
(async()=>{
 const [username,email,password]=process.argv.slice(2);
 if(!username||!email||!password){console.log('Usage: npm run create-admin -- username 07515@srp2.ac.th password');process.exit(1);}
 if(email.toLowerCase()!=='07515@srp2.ac.th'){console.error('Admin email must match the authorized address.');process.exit(1);}
 const db=new Database('godworld.sqlite');
 db.prepare('INSERT INTO users(username,email,password_hash) VALUES(?,?,?)')
   .run(username,email,await bcrypt.hash(password,12));
 console.log('Admin account created. Keep the password private.');
})();

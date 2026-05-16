const sqlite3 = require('sqlite3').verbose();
const path = require('path');
const crypto = require('crypto');
const bcrypt = require('bcryptjs');

const dbPath = path.join(__dirname, 'socialbook.db');
const db = new sqlite3.Database(dbPath);

const users = [
    { FirstName: 'Muhammad', LastName: 'Abbas', email: 'abbas_khan@gmail.com', Gender: 'Male', BirthDate: '1995-05-22' },
    { FirstName: 'Muhammad', LastName: 'Asim', email: 'asim_khan@gmail.com', Gender: 'Male', BirthDate: '1998-01-01' },
    { FirstName: 'Khan', LastName: 'Muhammad', email: 'khan_muhammad@gmail.com', Gender: 'Male', BirthDate: '1990-10-03' },
    { FirstName: 'Sarah', LastName: 'Khan', email: 'sarah_khan@gmail.com', Gender: 'Female', BirthDate: '1996-08-15' },
    { FirstName: 'Jane', LastName: 'Doe', email: 'jane_doe@gmail.com', Gender: 'Female', BirthDate: '1992-11-11' }
];

async function seed() {
    const salt = await bcrypt.genSalt(10);
    const hashedPassword = await bcrypt.hash('Admin@123', salt);

    db.serialize(() => {
        // Clear existing data to ensure clean IDs
        db.run("DELETE FROM friendships");
        db.run("DELETE FROM likes");
        db.run("DELETE FROM comments");
        db.run("DELETE FROM posts");
        db.run("DELETE FROM users");

        const stmt = db.prepare(`INSERT INTO users (id, FirstName, LastName, FullName, email, password, BirthDate, Gender) 
                                 VALUES (?, ?, ?, ?, ?, ?, ?, ?)`);

        users.forEach(user => {
            const id = crypto.randomUUID();
            const FullName = `${user.FirstName} ${user.LastName}`;
            stmt.run(
                id,
                user.FirstName,
                user.LastName,
                FullName,
                user.email,
                hashedPassword,
                user.BirthDate,
                user.Gender
            );
        });

        stmt.finalize();

        // Seed some friendships after users are inserted
        db.all("SELECT id FROM users ORDER BY FirstName", [], (err, rows) => {
            if (rows && rows.length >= 4) {
                const ids = rows.map(r => r.id);
                const friendshipStmt = db.prepare(`INSERT INTO friendships (Id, RequesterId, ReceiverId, IsAccepted) VALUES (?, ?, ?, ?)`);
                
                // Muhammad Abbas (ids[1]) friends with Muhammad Asim (ids[2]) and Sarah (ids[4])
                // Wait, order might be different. Let's just use indices safely.
                friendshipStmt.run(crypto.randomUUID(), ids[0], ids[1], 1);
                friendshipStmt.run(crypto.randomUUID(), ids[0], ids[3], 1);
                friendshipStmt.finalize();
                console.log("Database seeded with friendships.");
            }
        });

        console.log("Database seeded with 5 test users (Passwords Hashed).");
    });
}

seed().then(() => {
    setTimeout(() => db.close(), 1000);
});

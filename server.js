const express = require('express');
const sqlite3 = require('sqlite3').verbose();
const path = require('path');
const bodyParser = require('body-parser');
const cors = require('cors');
const crypto = require('crypto');
const multer = require('multer');
const bcrypt = require('bcryptjs');
const jwt = require('jsonwebtoken');

const app = express();
const port = 3000;
const JWT_SECRET = 'your-super-secret-key-change-this-in-production';

// Database connection
const dbPath = path.join(__dirname, 'database', 'socialbook.db');
const db = new sqlite3.Database(dbPath);

// Middleware
app.use(cors());
app.use(bodyParser.json());

// Diagnostic route
app.get('/api/health', (req, res) => res.json({ status: 'ok', time: new Date() }));

// Auth Middleware
function authenticateToken(req, res, next) {
    const authHeader = req.headers['authorization'];
    const token = authHeader && authHeader.split(' ')[1];
    if (!token) return res.status(401).json({ error: 'Access denied.' });
    jwt.verify(token, JWT_SECRET, (err, user) => {
        if (err) return res.status(403).json({ error: 'Invalid token.' });
        req.user = user;
        next();
    });
}

// Multer Config
const storyStorage = multer.diskStorage({
    destination: (req, file, cb) => cb(null, 'public/uploads/stories/'),
    filename: (req, file, cb) => cb(null, Date.now() + '-' + Math.round(Math.random() * 1E9) + path.extname(file.originalname))
});
const uploadStory = multer({ storage: storyStorage });

const postStorage = multer.diskStorage({
    destination: (req, file, cb) => cb(null, 'public/uploads/posts/'),
    filename: (req, file, cb) => cb(null, Date.now() + '-' + Math.round(Math.random() * 1E9) + path.extname(file.originalname))
});
const uploadPost = multer({ storage: postStorage });

const profileStorage = multer.diskStorage({
    destination: (req, file, cb) => cb(null, 'public/uploads/profiles/'),
    filename: (req, file, cb) => cb(null, Date.now() + '-' + Math.round(Math.random() * 1E9) + path.extname(file.originalname))
});
const uploadProfile = multer({ storage: profileStorage });

// AUTH
app.post('/api/login', (req, res) => {
    const { email, password } = req.body;
    db.get(`SELECT * FROM users WHERE email = ?`, [email], async (err, row) => {
        if (err || !row) return res.status(401).json({ error: 'Invalid credentials' });
        const valid = await bcrypt.compare(password, row.password);
        if (!valid) return res.status(401).json({ error: 'Invalid credentials' });
        const token = jwt.sign({ id: row.id, email: row.email, fullName: row.FullName }, JWT_SECRET, { expiresIn: '24h' });
        res.json({ token, user: { id: row.id, firstName: row.FirstName, lastName: row.LastName, fullName: row.FullName, ProfilePictureUrl: row.ProfilePictureUrl } });
    });
});

app.post('/api/register', async (req, res) => {
    try {
        const { firstName, lastName, email, password, birthDay, birthMonth, birthYear, gender } = req.body;
        const salt = await bcrypt.genSalt(10);
        const hashedPassword = await bcrypt.hash(password, salt);
        const id = crypto.randomUUID();
        const FullName = `${firstName} ${lastName}`;
        const BirthDate = `${birthYear}-${String(birthMonth).padStart(2, '0')}-${String(birthDay).padStart(2, '0')}`;
        db.run(`INSERT INTO users (id, FirstName, LastName, FullName, email, password, BirthDate, Gender) VALUES (?, ?, ?, ?, ?, ?, ?, ?)`, 
            [id, firstName, lastName, FullName, email, hashedPassword, BirthDate, gender], (err) => {
            if (err) return res.status(500).json({ error: err.message });
            res.json({ message: 'User registered successfully' });
        });
    } catch (err) { res.status(500).json({ error: err.message }); }
});

// SEARCH
app.get('/api/search/users', authenticateToken, (req, res) => {
    const q = req.query.q;
    if (!q) return res.json([]);
    
    const query = `
        SELECT id, FirstName as firstName, LastName as lastName, FullName as fullName, ProfilePictureUrl 
        FROM users 
        WHERE (FirstName LIKE ? OR LastName LIKE ? OR FullName LIKE ?) 
        LIMIT 10
    `;
    const val = `%${q}%`;
    db.all(query, [val, val, val], (err, rows) => {
        if (err) return res.status(500).json({ error: err.message });
        res.json(rows);
    });
});

// FRIENDS & USERS
app.get('/api/users', authenticateToken, (req, res) => {
    const userId = req.user.id;
    // Get suggestions: People I'm not friends with and haven't sent/received requests from
    const query = `
        SELECT id, FirstName as firstName, LastName as lastName, FullName as fullName, ProfilePictureUrl, CoverPictureUrl,
        (SELECT Id FROM friendships WHERE (RequesterId = ? AND ReceiverId = users.id) OR (RequesterId = users.id AND ReceiverId = ?) LIMIT 1) as friendshipId,
        (SELECT CASE 
            WHEN IsAccepted = 1 THEN 'accepted'
            WHEN RequesterId = ? THEN 'sent'
            ELSE 'received'
         END FROM friendships WHERE (RequesterId = ? AND ReceiverId = users.id) OR (RequesterId = users.id AND ReceiverId = ?) LIMIT 1) as status
        FROM users WHERE id != ?
    `;
    db.all(query, [userId, userId, userId, userId, userId, userId], (err, rows) => {
        if (err) return res.status(500).json({ error: err.message });
        res.json(rows);
    });
});

app.get('/api/friend-requests', authenticateToken, (req, res) => {
    const userId = req.user.id;
    const query = `
        SELECT f.Id as id, u.id as requesterId, u.FullName as requesterName, u.ProfilePictureUrl as requesterPic
        FROM friendships f
        JOIN users u ON f.RequesterId = u.id
        WHERE f.ReceiverId = ? AND f.IsAccepted = 0
    `;
    db.all(query, [userId], (err, rows) => {
        if (err) return res.status(500).json({ error: err.message });
        res.json(rows);
    });
});

app.post('/api/friend-requests', authenticateToken, (req, res) => {
    const { receiverId } = req.body;
    const requesterId = req.user.id;
    db.run(`INSERT INTO friendships (Id, RequesterId, ReceiverId, IsAccepted) VALUES (?, ?, ?, 0)`, 
        [crypto.randomUUID(), requesterId, receiverId], (err) => {
        if (err) return res.status(500).json({ error: err.message });
        res.json({ message: 'Friend request sent' });
    });
});

app.post('/api/friend-requests/:id/accept', authenticateToken, (req, res) => {
    db.run(`UPDATE friendships SET IsAccepted = 1 WHERE Id = ?`, [req.params.id], (err) => {
        if (err) return res.status(500).json({ error: err.message });
        res.json({ message: 'Request accepted' });
    });
});

app.post('/api/friend-requests/:id/reject', authenticateToken, (req, res) => {
    db.run(`DELETE FROM friendships WHERE Id = ?`, [req.params.id], (err) => {
        if (err) return res.status(500).json({ error: err.message });
        res.json({ message: 'Request rejected/removed' });
    });
});

console.log("Friend routes initialized: /api/users, /api/friend-requests");

app.get('/api/users/:id', authenticateToken, (req, res) => {
    const targetUserId = req.params.id === 'me' ? req.user.id : req.params.id;
    db.get(`SELECT id, FirstName, LastName, FullName, email, ProfilePictureUrl, CoverPictureUrl, Gender, BirthDate, Location, Work, Education, Bio FROM users WHERE id = ?`, [targetUserId], (err, row) => {
        if (err) return res.status(500).json({ error: err.message });
        if (!row) return res.status(404).json({ error: 'User not found' });
        
        // Also get friendship status if not 'me'
        if (targetUserId !== req.user.id) {
            db.get(`SELECT Id, IsAccepted, RequesterId FROM friendships WHERE (RequesterId = ? AND ReceiverId = ?) OR (RequesterId = ? AND ReceiverId = ?)`, 
                [req.user.id, targetUserId, targetUserId, req.user.id], (err, fRow) => {
                let status = 'none';
                let friendshipId = null;
                if (fRow) {
                    friendshipId = fRow.Id;
                    if (fRow.IsAccepted) status = 'friends';
                    else if (fRow.RequesterId === req.user.id) status = 'sent';
                    else status = 'received';
                }
                res.json({ ...row, friendshipStatus: status, friendshipId });
            });
        } else {
            res.json({ ...row, friendshipStatus: 'me' });
        }
    });
});

app.get('/api/users/:id/friends', authenticateToken, (req, res) => {
    const targetUserId = req.params.id === 'me' ? req.user.id : req.params.id;
    const query = `
        SELECT u.id, u.FirstName, u.LastName, u.FullName, u.ProfilePictureUrl 
        FROM users u
        JOIN friendships f ON (u.id = f.RequesterId OR u.id = f.ReceiverId)
        WHERE (f.RequesterId = ? OR f.ReceiverId = ?) 
        AND f.IsAccepted = 1 
        AND u.id != ?
    `;
    db.all(query, [targetUserId, targetUserId, targetUserId], (err, rows) => {
        if (err) return res.status(500).json({ error: err.message });
        res.json(rows);
    });
});

app.put('/api/users/profile', authenticateToken, (req, res) => {
    const { bio, location, work, education } = req.body;
    db.run(`UPDATE users SET Bio = ?, Location = ?, Work = ?, Education = ? WHERE id = ?`, 
        [bio, location, work, education, req.user.id], (err) => {
        if (err) return res.status(500).json({ error: err.message });
        res.json({ message: 'Profile updated successfully' });
    });
});

app.put('/api/users/profile-picture', authenticateToken, uploadProfile.single('image'), (req, res) => {
    const mediaUrl = req.file ? `/uploads/profiles/${req.file.filename}` : null;
    db.run(`UPDATE users SET ProfilePictureUrl = ? WHERE id = ?`, [mediaUrl, req.user.id], (err) => {
        if (err) return res.status(500).json({ error: err.message });
        res.json({ message: 'Profile picture updated', url: mediaUrl });
    });
});

app.put('/api/users/cover-picture', authenticateToken, uploadProfile.single('image'), (req, res) => {
    const mediaUrl = req.file ? `/uploads/profiles/${req.file.filename}` : null;
    db.run(`UPDATE users SET CoverPictureUrl = ? WHERE id = ?`, [mediaUrl, req.user.id], (err) => {
        if (err) return res.status(500).json({ error: err.message });
        res.json({ message: 'Cover picture updated', url: mediaUrl });
    });
});

// Remove profile picture
app.delete('/api/users/profile-picture', authenticateToken, (req, res) => {
    db.run(`UPDATE users SET ProfilePictureUrl = NULL WHERE id = ?`, [req.user.id], (err) => {
        if (err) return res.status(500).json({ error: err.message });
        res.json({ message: 'Profile picture removed' });
    });
});

// Remove cover picture
app.delete('/api/users/cover-picture', authenticateToken, (req, res) => {
    db.run(`UPDATE users SET CoverPictureUrl = NULL WHERE id = ?`, [req.user.id], (err) => {
        if (err) return res.status(500).json({ error: err.message });
        res.json({ message: 'Cover picture removed' });
    });
});

app.use(express.static('public'));

// POSTS
app.get('/api/posts', authenticateToken, (req, res) => {
    const userId = req.user.id;
    const query = `
        SELECT p.*, u.FirstName as firstName, u.LastName as lastName, u.ProfilePictureUrl as authorPic,
               (SELECT COUNT(*) FROM likes WHERE PostId = p.Id) as likesCount,
               (SELECT COUNT(*) FROM likes WHERE PostId = p.Id AND UserId = ?) as isLiked,
               (SELECT COUNT(*) FROM comments WHERE PostId = p.Id) as commentsCount
        FROM posts p JOIN users u ON p.AuthorId = u.id 
        WHERE p.Privacy = 'Public' OR p.AuthorId = ? OR (p.Privacy = 'Friends' AND p.AuthorId IN (
            SELECT RequesterId FROM friendships WHERE ReceiverId = ? AND IsAccepted = 1 UNION SELECT ReceiverId FROM friendships WHERE RequesterId = ? AND IsAccepted = 1
        )) ORDER BY p.CreatedAt DESC`;
    db.all(query, [userId, userId, userId, userId], (err, rows) => {
        if (err) return res.status(500).json({ error: err.message });
        res.json(rows);
    });
});

app.post('/api/posts', authenticateToken, uploadPost.single('media'), (req, res) => {
    const { content, privacy, Location, Feeling, TaggedWith, BackgroundColor, TextColor, FontFamily } = req.body;
    const userId = req.user.id;
    const id = crypto.randomUUID();
    const mediaUrl = req.file ? `/uploads/posts/${req.file.filename}` : null;
    const mediaType = req.file ? (req.file.mimetype.startsWith('video') ? 'video' : 'image') : null;
    db.run(`INSERT INTO posts (Id, AuthorId, Content, MediaUrl, MediaType, Location, Feeling, TaggedWith, BackgroundColor, TextColor, FontFamily, Privacy) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`, 
        [id, userId, content, mediaUrl, mediaType, Location, Feeling, TaggedWith, BackgroundColor, TextColor, FontFamily, privacy || 'Public'], (err) => {
        if (err) return res.status(500).json({ error: err.message });
        res.json({ message: 'Post created successfully', postId: id });
    });
});

app.post('/api/posts/:id/like', authenticateToken, (req, res) => {
    const postId = req.params.id;
    const userId = req.user.id;
    db.get(`SELECT * FROM likes WHERE PostId = ? AND UserId = ?`, [postId, userId], (err, row) => {
        if (err) return res.status(500).json({ error: err.message });
        if (row) {
            db.run(`DELETE FROM likes WHERE PostId = ? AND UserId = ?`, [postId, userId], (err) => {
                if (err) return res.status(500).json({ error: err.message });
                res.json({ liked: false });
            });
        } else {
            db.run(`INSERT INTO likes (Id, PostId, UserId) VALUES (?, ?, ?)`, [crypto.randomUUID(), postId, userId], (err) => {
                if (err) return res.status(500).json({ error: err.message });
                res.json({ liked: true });
            });
        }
    });
});

// COMMENTS
app.get('/api/posts/:id/comments', authenticateToken, (req, res) => {
    const postId = req.params.id;
    const query = `
        SELECT c.*, u.FirstName as firstName, u.LastName as lastName, u.FullName as fullName, u.ProfilePictureUrl as authorPic
        FROM comments c JOIN users u ON c.AuthorId = u.id
        WHERE c.PostId = ?
        ORDER BY c.CreatedAt ASC`;
    db.all(query, [postId], (err, rows) => {
        if (err) return res.status(500).json({ error: err.message });
        res.json(rows);
    });
});

app.post('/api/posts/:id/comments', authenticateToken, (req, res) => {
    const postId = req.params.id;
    const userId = req.user.id;
    const { content } = req.body;
    const id = crypto.randomUUID();
    db.run(`INSERT INTO comments (Id, PostId, AuthorId, Content) VALUES (?, ?, ?, ?)`, [id, postId, userId, content], (err) => {
        if (err) return res.status(500).json({ error: err.message });
        res.json({ message: 'Comment added successfully', commentId: id });
    });
});

// STORIES
app.get('/api/stories', authenticateToken, (req, res) => {
    const userId = req.user.id;
    const query = `
        SELECT stories.*, users.FirstName as firstName, users.LastName as lastName, users.FullName as fullName, users.ProfilePictureUrl 
        FROM stories JOIN users ON stories.UserId = users.id 
        WHERE stories.UserId = ? OR stories.UserId IN (
            SELECT RequesterId FROM friendships WHERE ReceiverId = ? AND IsAccepted = 1 UNION SELECT ReceiverId FROM friendships WHERE RequesterId = ? AND IsAccepted = 1
        ) ORDER BY stories.CreatedAt DESC`;
    db.all(query, [userId, userId, userId], (err, rows) => {
        if (err) return res.status(500).json({ error: err.message });
        res.json(rows);
    });
});

app.post('/api/stories', authenticateToken, uploadStory.single('media'), (req, res) => {
    const userId = req.user.id;
    const { expiresAt } = req.body;
    const mediaUrl = `/uploads/stories/${req.file.filename}`;
    const mediaType = req.file.mimetype.startsWith('video') ? 'video' : 'image';
    const id = crypto.randomUUID();
    db.run(`INSERT INTO stories (Id, UserId, MediaUrl, MediaType, ExpiresAt) VALUES (?, ?, ?, ?, ?)`, [id, userId, mediaUrl, mediaType, expiresAt], (err) => {
        if (err) return res.status(500).json({ error: err.message });
        res.json({ message: 'Story created successfully', storyId: id, mediaUrl });
    });
});

app.listen(port, () => {
    console.log(`Server running at http://localhost:${port}`);
});

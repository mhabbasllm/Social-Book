const sqlite3 = require('sqlite3').verbose();
const path = require('path');

const dbPath = path.join(__dirname, 'socialbook.db');
const db = new sqlite3.Database(dbPath);

db.serialize(() => {
    // Drop existing tables to refresh schema
    db.run("DROP TABLE IF EXISTS marketplace_items");
    db.run("DROP TABLE IF EXISTS messages");
    db.run("DROP TABLE IF EXISTS story_views");
    db.run("DROP TABLE IF EXISTS story_likes");
    db.run("DROP TABLE IF EXISTS story_comments");
    db.run("DROP TABLE IF EXISTS stories");
    db.run("DROP TABLE IF EXISTS friendships");
    db.run("DROP TABLE IF EXISTS likes");
    db.run("DROP TABLE IF EXISTS comments");
    db.run("DROP TABLE IF EXISTS posts");
    db.run("DROP TABLE IF EXISTS users");

    // Create Users table (AppUser)
    db.run(`CREATE TABLE users (
        id TEXT PRIMARY KEY NOT NULL,
        FirstName TEXT,
        LastName TEXT,
        FullName TEXT,
        BirthDate TEXT,
        ProfilePictureUrl TEXT,
        CoverPictureUrl TEXT,
        Gender TEXT,
        Bio TEXT,
        Location TEXT,
        Work TEXT,
        Education TEXT,
        IsVerified INTEGER DEFAULT 0,
        OtpCode TEXT,
        OtpExpiry DATETIME,
        CreatedAt DATETIME DEFAULT CURRENT_TIMESTAMP,
        email TEXT UNIQUE NOT NULL,
        password TEXT NOT NULL
    )`);

    // Create Posts table
    db.run(`CREATE TABLE posts (
        Id TEXT PRIMARY KEY NOT NULL,
        Content TEXT,
        MediaUrl TEXT,
        MediaType TEXT,
        Location TEXT,
        Feeling TEXT,
        TaggedWith TEXT,
        BackgroundColor TEXT,
        TextColor TEXT,
        FontFamily TEXT,
        Privacy TEXT DEFAULT 'Public',
        CreatedAt DATETIME DEFAULT CURRENT_TIMESTAMP,
        SharedPostId TEXT,
        AuthorId TEXT NOT NULL,
        FOREIGN KEY(AuthorId) REFERENCES users(id),
        FOREIGN KEY(SharedPostId) REFERENCES posts(Id)
    )`);

    // Create Comments table
    db.run(`CREATE TABLE comments (
        Id TEXT PRIMARY KEY NOT NULL,
        Content TEXT NOT NULL,
        CreatedAt DATETIME DEFAULT CURRENT_TIMESTAMP,
        AuthorId TEXT NOT NULL,
        PostId TEXT NOT NULL,
        FOREIGN KEY(AuthorId) REFERENCES users(id),
        FOREIGN KEY(PostId) REFERENCES posts(Id)
    )`);

    // Create Likes table
    db.run(`CREATE TABLE likes (
        Id TEXT PRIMARY KEY NOT NULL,
        UserId TEXT NOT NULL,
        PostId TEXT NOT NULL,
        FOREIGN KEY(UserId) REFERENCES users(id),
        FOREIGN KEY(PostId) REFERENCES posts(Id)
    )`);

    // Create Friendships table
    db.run(`CREATE TABLE friendships (
        Id TEXT PRIMARY KEY NOT NULL,
        RequesterId TEXT NOT NULL,
        ReceiverId TEXT NOT NULL,
        IsAccepted INTEGER DEFAULT 0,
        CreatedAt DATETIME DEFAULT CURRENT_TIMESTAMP,
        FOREIGN KEY(RequesterId) REFERENCES users(id),
        FOREIGN KEY(ReceiverId) REFERENCES users(id)
    )`);

    // Create Stories table
    db.run(`CREATE TABLE stories (
        Id TEXT PRIMARY KEY NOT NULL,
        MediaUrl TEXT,
        MediaType TEXT,
        CreatedAt DATETIME DEFAULT CURRENT_TIMESTAMP,
        ExpiresAt DATETIME,
        UserId TEXT NOT NULL,
        FOREIGN KEY(UserId) REFERENCES users(id)
    )`);

    // Create Story Comments table
    db.run(`CREATE TABLE story_comments (
        Id TEXT PRIMARY KEY NOT NULL,
        Content TEXT NOT NULL,
        CreatedAt DATETIME DEFAULT CURRENT_TIMESTAMP,
        AuthorId TEXT NOT NULL,
        StoryId TEXT NOT NULL,
        FOREIGN KEY(AuthorId) REFERENCES users(id),
        FOREIGN KEY(StoryId) REFERENCES stories(Id)
    )`);

    // Create Story Likes table
    db.run(`CREATE TABLE story_likes (
        Id TEXT PRIMARY KEY NOT NULL,
        UserId TEXT NOT NULL,
        StoryId TEXT NOT NULL,
        FOREIGN KEY(UserId) REFERENCES users(id),
        FOREIGN KEY(StoryId) REFERENCES stories(Id)
    )`);

    // Create Story Views table
    db.run(`CREATE TABLE story_views (
        Id TEXT PRIMARY KEY NOT NULL,
        UserId TEXT NOT NULL,
        StoryId TEXT NOT NULL,
        ViewedAt DATETIME DEFAULT CURRENT_TIMESTAMP,
        FOREIGN KEY(UserId) REFERENCES users(id),
        FOREIGN KEY(StoryId) REFERENCES stories(Id)
    )`);

    // Create Messages table
    db.run(`CREATE TABLE messages (
        Id TEXT PRIMARY KEY NOT NULL,
        Content TEXT NOT NULL,
        CreatedAt DATETIME DEFAULT CURRENT_TIMESTAMP,
        SenderId TEXT NOT NULL,
        ReceiverId TEXT NOT NULL,
        IsRead INTEGER DEFAULT 0,
        MessageType TEXT DEFAULT 'text',
        MediaUrl TEXT,
        FOREIGN KEY(SenderId) REFERENCES users(id),
        FOREIGN KEY(ReceiverId) REFERENCES users(id)
    )`);

    // Create Marketplace Items table
    db.run(`CREATE TABLE marketplace_items (
        Id TEXT PRIMARY KEY NOT NULL,
        Title TEXT NOT NULL,
        Description TEXT NOT NULL,
        Price REAL NOT NULL,
        Category TEXT,
        Condition TEXT,
        Location TEXT,
        ImageUrl TEXT,
        CreatedAt DATETIME DEFAULT CURRENT_TIMESTAMP,
        IsSold INTEGER DEFAULT 0,
        SellerId TEXT NOT NULL,
        FOREIGN KEY(SellerId) REFERENCES users(id)
    )`);

    console.log("Database initialized with all tables from C# models.");
});

db.close();

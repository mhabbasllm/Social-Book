# SocialBook

SocialBook is a high-fidelity, full-stack social media platform inspired by modern social networking aesthetics. It provides a seamless experience for users to connect, share media, and interact with friends.

## 🚀 Core Features

### 📬 Social Feed & Interaction
- **Dynamic Post Feed**: Real-time rendering of text and media posts (images/videos).
- **Advanced Comment System**: Interactive comment threads with a modern bubble UI and top-level input for ease of use.
- **Like System**: One-click reactions with live count updates.
- **Privacy Controls**: Per-post privacy settings (Public, Friends, Only Me).

### 📸 Stories
- **Snapchat-Style Stories**: Visual reel for sharing ephemeral content.
- **Story Viewer**: High-fidelity viewer with interactive **timebars** (progress bars) and navigation.
- **UTC Sync**: All story and post timestamps are synchronized to UTC for accurate "time ago" displays (e.g., "5h").

### 👥 Connections & Profiles
- **Friend Request System**: Real-time management of incoming and outgoing friend requests.
- **Interactive Contacts**: Global sidebar with clickable contacts for instant profile navigation.
- **Rich User Profiles**: Customizable cover photos, profile pictures, bios, and work/education history.
- **Responsive Profile Layout**: Expanded, immersive profile view that maximizes screen real estate.

## 🛠️ Tech Stack
- **Frontend**: Vanilla JavaScript (ES6+), Semantic HTML5, Custom Modern CSS.
- **Backend**: Node.js, Express.js.
- **Database**: SQLite (SQL-based persistence).
- **Authentication**: JWT (JSON Web Tokens) with secure local storage.

## 🏁 Getting Started

### 1. Install Dependencies
```bash
npm install
```

### 2. Database Setup
To initialize the database schema and create necessary tables (`users`, `posts`, `friendships`, `comments`, `stories`):
```bash
node database/init.js
```
*Note: You can also run `node database/seed.js` if you want to populate the app with some initial demo data.*

### 3. Run the App
```bash
npm start
```
Open `http://localhost:3000` in your browser.

## ⚠️ Not Available / Coming Soon
The following features are currently **under development** or not yet implemented:
- **Search Logic**: The search bar in the navbar is visual-only and does not yet filter users or posts.
- **Real-time Chat**: Direct messaging between users is not yet available.
- **Notifications Hub**: Interactive notification dropdown for likes/comments.
- **Marketplace & Video Hub**: Sidebar links for Marketplace, Video, and Groups are placeholders.
- **Password Recovery**: Currently, there is no "Forgot Password" flow.
- **Media Lightbox**: Detailed view for photos and videos is in a basic state.

## 📂 Project Structure
- `/public`: Frontend assets (HTML, CSS, JS).
  - `/js`: Core logic for index, profile, and friends.
  - `/css`: Modular styling for different components.
- `/server.js`: Express API routes and database configuration.
- `/database`: 
  - `init.js`: Schema creation script.
  - `seed.js`: Demo data script.
  - `socialbook.db`: The SQLite database file.

---
*Developed with a focus on visual excellence and premium user experience.*

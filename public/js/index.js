const user = JSON.parse(localStorage.getItem('user'));
const token = localStorage.getItem('token');

if (!user || !token) {
    window.location.href = 'login.html';
}

// Helper for authenticated fetch
async function authFetch(url, options = {}) {
    const headers = {
        'Authorization': `Bearer ${token}`,
        ...options.headers
    };
    
    if (options.body && !(options.body instanceof FormData)) {
        headers['Content-Type'] = 'application/json';
    }

    const response = await fetch(url, { ...options, headers });
    if (response.status === 401 || response.status === 403) logout();
    return response;
}

// Update UI with user info
document.addEventListener('DOMContentLoaded', () => {
    const safeFirstName = user.firstName || 'User';
    const safeLastName = user.lastName || '';
    const fullName = `${safeFirstName} ${safeLastName}`.trim();
    
    document.querySelectorAll('[data-avatar]').forEach(el => {
        el.setAttribute('data-name', fullName);
        if (user.ProfilePictureUrl) el.setAttribute('data-url', user.ProfilePictureUrl);
    });
    renderAvatars();

    document.getElementById('nav-username').textContent = safeFirstName;
    document.getElementById('sidebar-name').textContent = fullName;
    document.getElementById('cp-user-name').textContent = safeFirstName;
    document.getElementById('modal-user-name').textContent = fullName;

    fetchPosts();
    fetchContacts();
    fetchStories();
    fetchRequests(); // Add requests to index.js

    const reqBtn = document.getElementById('requests-btn');
    if (reqBtn) {
        reqBtn.addEventListener('click', (e) => {
            const dropdown = document.getElementById('requests-dropdown');
            dropdown.style.display = dropdown.style.display === 'none' ? 'block' : 'none';
            e.stopPropagation();
        });
        document.addEventListener('click', () => {
            document.getElementById('requests-dropdown').style.display = 'none';
        });
        document.getElementById('requests-dropdown').addEventListener('click', e => e.stopPropagation());
    }

    const reel = document.getElementById('stories-reel');
    document.getElementById('next-story').onclick = () => reel.scrollBy({ left: 300, behavior: 'smooth' });
    document.getElementById('prev-story').onclick = () => reel.scrollBy({ left: -300, behavior: 'smooth' });
});

async function fetchStories() {
    try {
        const response = await authFetch('/api/stories');
        const allStories = await response.json();
        const groups = {};
        allStories.forEach(s => {
            if (!groups[s.UserId]) groups[s.UserId] = { userId: s.UserId, fullName: s.fullName, ProfilePictureUrl: s.ProfilePictureUrl, stories: [] };
            groups[s.UserId].stories.push(s);
        });

        let storyGroups = Object.values(groups);
        
        // Sort so current user's story is always first
        storyGroups.sort((a, b) => {
            if (a.userId === user.id) return -1;
            if (b.userId === user.id) return 1;
            return 0;
        });

        const reel = document.getElementById('stories-reel');
        const createCard = reel.querySelector('.create-story-card');
        reel.innerHTML = '';
        reel.appendChild(createCard);

        const createAvatar = document.getElementById('create-story-avatar');
        if (user.ProfilePictureUrl) createAvatar.innerHTML = `<img src="${user.ProfilePictureUrl}" style="width: 100%; height: 100%; object-fit: cover;">`;

        storyGroups.forEach((group, index) => {
            const card = document.createElement('div');
            card.className = 'story-card user-story-card';
            card.onclick = () => openStoryViewer(storyGroups, index);
            const firstStory = group.stories[0];
            const mediaHtml = firstStory.MediaType === 'video' ? `<video src="${firstStory.MediaUrl}" class="story-bg-media"></video>` : `<img src="${firstStory.MediaUrl}" class="story-bg-media">`;
            card.innerHTML = `${mediaHtml}<div class="story-overlay"><div class="story-avatar-container"><div class="avatar-ring-inner"><div data-avatar data-name="${group.fullName}" data-url="${group.ProfilePictureUrl || ''}" data-size="36"></div></div></div><span class="story-user-name">${group.fullName}</span></div>`;
            reel.appendChild(card);
        });
        renderAvatars();
    } catch (error) { console.error('Error:', error); }
}

// Story Upload
document.getElementById('story-upload').addEventListener('change', async (e) => {
    const file = e.target.files[0];
    if (!file) return;
    const formData = new FormData();
    formData.append('media', file);
    formData.append('expiresAt', new Date(Date.now() + 24 * 60 * 60 * 1000).toISOString());
    try {
        const response = await authFetch('/api/stories', { method: 'POST', body: formData });
        if (response.ok) fetchStories();
    } catch (error) { console.error('Error:', error); }
    finally { e.target.value = ''; }
});

// Story Viewer
let currentGroups = [], currentGroupIdx = 0, currentStoryIdx = 0, storyTimer = null;
function openStoryViewer(groups, index) {
    currentGroups = groups; currentGroupIdx = index; currentStoryIdx = 0;
    document.getElementById('story-viewer').style.display = 'flex';
    showStory();
}

function showStory() {
    const group = currentGroups[currentGroupIdx];
    const story = group.stories[currentStoryIdx];
    const container = document.getElementById('story-content-container');
    const authorName = document.getElementById('story-author-name');
    const authorAvatar = document.getElementById('story-author-avatar');
    const progressContainer = document.getElementById('story-progress-bars');
    const timeDisplay = document.getElementById('story-time');

    authorName.textContent = group.fullName;
    if (timeDisplay) timeDisplay.textContent = timeAgo(story.CreatedAt);
    authorAvatar.innerHTML = `<div data-avatar data-name="${group.fullName}" data-url="${group.ProfilePictureUrl || ''}" data-size="36"></div>`;
    renderAvatars();

    progressContainer.innerHTML = '';
    group.stories.forEach((_, i) => {
        const bar = document.createElement('div');
        bar.className = 'progress-bar-bg';
        bar.innerHTML = `<div class="progress-bar-fill" style="width: ${i < currentStoryIdx ? '100%' : '0%'}"></div>`;
        progressContainer.appendChild(bar);
    });

    if (storyTimer) clearInterval(storyTimer);
    if (story.MediaType === 'video') {
        container.innerHTML = `<video src="${story.MediaUrl}" id="active-story-video" class="story-media" autoplay playsinline></video>`;
        const v = document.getElementById('active-story-video');
        v.onloadedmetadata = () => startProgress(v.duration || 5);
        v.onended = nextStory;
        v.play().catch(() => { v.muted = true; v.play(); });
    } else {
        container.innerHTML = `<img src="${story.MediaUrl}" class="story-media">`;
        startProgress(5);
    }
}

function startProgress(dur) {
    const activeBar = document.getElementById('story-progress-bars').children[currentStoryIdx].querySelector('.progress-bar-fill');
    const start = Date.now(), ms = dur * 1000;
    storyTimer = setInterval(() => {
        const prog = Math.min(((Date.now() - start) / ms) * 100, 100);
        activeBar.style.width = `${prog}%`;
        if (prog >= 100) {
            clearInterval(storyTimer);
            if (currentGroups[currentGroupIdx].stories[currentStoryIdx].MediaType !== 'video') nextStory();
        }
    }, 50);
}

function nextStory() {
    const g = currentGroups[currentGroupIdx];
    if (currentStoryIdx < g.stories.length - 1) { currentStoryIdx++; showStory(); }
    else if (currentGroupIdx < currentGroups.length - 1) { currentGroupIdx++; currentStoryIdx = 0; showStory(); }
    else closeStoryViewer();
}

function prevStory() {
    if (currentStoryIdx > 0) { currentStoryIdx--; showStory(); }
    else if (currentGroupIdx > 0) { currentGroupIdx--; currentStoryIdx = currentGroups[currentGroupIdx].stories.length - 1; showStory(); }
}

function closeStoryViewer() {
    document.getElementById('story-viewer').style.display = 'none';
    if (storyTimer) clearInterval(storyTimer);
    const v = document.getElementById('active-story-video'); if (v) v.pause();
}

document.getElementById('close-story-viewer').onclick = closeStoryViewer;
document.getElementById('story-next').onclick = nextStory;
document.getElementById('story-prev').onclick = prevStory;

// Post Modal Logic
const postModal = document.getElementById('post-modal');
const openModalBtn = document.getElementById('open-post-modal');
const closeModalBtn = document.getElementById('close-modal');
const mediaInput = document.getElementById('post-media-input');
const mediaPreview = document.getElementById('post-media-preview');
const previewImg = document.getElementById('preview-img');
const previewVid = document.getElementById('preview-vid');
const removeMediaBtn = document.getElementById('remove-media');

openModalBtn.addEventListener('click', () => { postModal.style.display = 'flex'; });
closeModalBtn.addEventListener('click', () => { postModal.style.display = 'none'; resetPostModal(); });

function resetPostModal() {
    document.getElementById('post-content').value = '';
    mediaInput.value = '';
    mediaPreview.classList.add('d-none');
    previewImg.classList.add('d-none');
    previewVid.classList.add('d-none');
}

mediaInput.addEventListener('change', (e) => {
    const file = e.target.files[0];
    if (!file) return;
    mediaPreview.classList.remove('d-none');
    const url = URL.createObjectURL(file);
    if (file.type.startsWith('image')) {
        previewImg.src = url; previewImg.classList.remove('d-none'); previewVid.classList.add('d-none');
    } else {
        previewVid.src = url; previewVid.classList.remove('d-none'); previewImg.classList.add('d-none');
    }
});

removeMediaBtn.addEventListener('click', () => {
    mediaInput.value = '';
    mediaPreview.classList.add('d-none');
});

document.getElementById('submit-post').addEventListener('click', async () => {
    const content = document.getElementById('post-content').value;
    const privacy = document.getElementById('post-privacy').value;
    const file = mediaInput.files[0];

    if (!content.trim() && !file) return;

    const formData = new FormData();
    formData.append('content', content);
    formData.append('privacy', privacy);
    if (file) formData.append('media', file);

    try {
        const res = await authFetch('/api/posts', { method: 'POST', body: formData });
        if (res.ok) { postModal.style.display = 'none'; resetPostModal(); fetchPosts(); }
    } catch (error) { console.error('Error:', error); }
});

async function likePost(postId) {
    try {
        const res = await authFetch(`/api/posts/${postId}/like`, { method: 'POST' });
        if (res.ok) fetchPosts(); // Refresh for accurate counts and state
    } catch (error) { console.error('Error liking post:', error); }
}

// Time Ago Helper
function timeAgo(dateString) {
    const now = new Date();
    // Force UTC by appending ' UTC' if not present
    const past = new Date(dateString + ' UTC');
    const diffInSeconds = Math.floor((now - past) / 1000);

    if (diffInSeconds < 60) return "Now";
    const diffInMinutes = Math.floor(diffInSeconds / 60);
    if (diffInMinutes < 60) return diffInMinutes + "m";
    const diffInHours = Math.floor(diffInMinutes / 60);
    if (diffInHours < 24) return diffInHours + "h";
    const diffInDays = Math.floor(diffInHours / 24);
    if (diffInDays < 7) return diffInDays + "d";
    const diffInWeeks = Math.floor(diffInDays / 7);
    if (diffInWeeks < 52) return diffInWeeks + "w";
    return Math.floor(diffInWeeks / 52) + "y";
}

async function fetchPosts() {
    try {
        const res = await authFetch('/api/posts');
        const posts = await res.json();
        const list = document.getElementById('posts-list');
        list.innerHTML = '';
        posts.forEach(p => {
            const el = document.createElement('div');
            el.className = 'fb-post';
            el.id = `post-${p.Id}`;
            const name = `${p.firstName} ${p.lastName}`;
            
            let privacyIcon = '<i class="fas fa-globe-americas"></i>';
            if (p.Privacy === 'Friends') privacyIcon = '<i class="fas fa-user-friends"></i>';
            if (p.Privacy === 'Only me') privacyIcon = '<i class="fas fa-lock"></i>';
            
            el.innerHTML = `
                <div class="post-header">
                    <div style="display: flex; gap: 10px; align-items: center;">
                        <div data-avatar data-name="${name}" data-url="${p.authorPic || ''}" data-size="40" style="cursor: pointer;" onclick="location.href='profile.html?id=${p.AuthorId}'"></div>
                        <div class="post-author-info">
                            <h4 style="cursor: pointer;" onclick="location.href='profile.html?id=${p.AuthorId}'">${name}</h4>
                            <div class="post-time" style="color: #65676b; font-size: 13px; display: flex; align-items: center; gap: 4px;">
                                ${timeAgo(p.CreatedAt)}
                                <span>&middot;</span>
                                <span>${privacyIcon}</span>
                            </div>
                        </div>
                    </div>
                    <i class="fas fa-ellipsis-h" style="color: #65676b; cursor: pointer;"></i>
                </div>
                <div class="post-content">${p.Content}</div>
                ${p.MediaUrl ? `
                    <div class="post-media-container">
                        ${p.MediaType === 'video' 
                            ? `<video src="${p.MediaUrl}" controls class="post-video"></video>` 
                            : `<img src="${p.MediaUrl}" class="post-image">`}
                    </div>
                ` : ''}
                <div class="post-stats">
                    <div class="likes-stat">
                        ${p.likesCount > 0 ? `<i class="fas fa-thumbs-up" style="color: #1877f2; margin-right: 5px;"></i> ${p.likesCount}` : ''}
                    </div>
                    <div class="comments-stat" style="cursor: pointer;" onclick="toggleComments('${p.Id}')">${p.commentsCount || 0} comments</div>
                </div>
                <div class="post-actions">
                    <button class="action-btn ${p.isLiked ? 'active' : ''}" onclick="likePost('${p.Id}')">
                        <i class="${p.isLiked ? 'fas' : 'far'} fa-thumbs-up"></i> Like
                    </button>
                    <button class="action-btn" onclick="toggleComments('${p.Id}')"><i class="far fa-comment"></i> Comment</button>
                    <button class="action-btn"><i class="fas fa-share"></i> Share</button>
                </div>
                
                <!-- Comment Section -->
                <div class="post-comments-section" id="comments-section-${p.Id}" style="display: none;">
                    <div class="add-comment-container" style="margin-bottom: 15px;">
                        <div data-avatar data-name="${user.fullName}" data-url="${user.ProfilePictureUrl || ''}" data-size="32"></div>
                        <div class="comment-input-wrapper">
                            <input type="text" id="comment-input-${p.Id}" placeholder="Write a comment..." onkeydown="if(event.key === 'Enter') postComment('${p.Id}')">
                        </div>
                    </div>
                    <div id="comments-list-${p.Id}"></div>
                </div>
            `;
            list.appendChild(el);
        });
        renderAvatars();
    } catch (error) { console.error('Error:', error); }
}

async function toggleComments(postId) {
    const section = document.getElementById(`comments-section-${postId}`);
    if (section.style.display === 'block') {
        section.style.display = 'none';
        return;
    }
    
    section.style.display = 'block';
    loadComments(postId);
    document.getElementById(`comment-input-${postId}`).focus();
}

async function loadComments(postId) {
    const list = document.getElementById(`comments-list-${postId}`);
    list.innerHTML = '<div class="text-center py-2"><div class="spinner-border spinner-border-sm text-primary"></div></div>';
    
    try {
        const res = await authFetch(`/api/posts/${postId}/comments`);
        const comments = await res.json();
        
        list.innerHTML = '';
        if (comments.length === 0) {
            list.innerHTML = '<div class="text-muted small py-2">No comments yet. Be the first to comment!</div>';
        } else {
            comments.forEach(c => {
                const el = document.createElement('div');
                el.className = 'comment-item';
                el.innerHTML = `
                    <div data-avatar data-name="${c.fullName}" data-url="${c.authorPic || ''}" data-size="32" style="cursor: pointer;" onclick="location.href='profile.html?id=${c.AuthorId}'"></div>
                    <div class="comment-bubble">
                        <span class="comment-author" onclick="location.href='profile.html?id=${c.AuthorId}'">${c.fullName}</span>
                        <div class="comment-text">${c.Content}</div>
                    </div>
                `;
                list.appendChild(el);
                
                const timeEl = document.createElement('div');
                timeEl.className = 'comment-time';
                timeEl.textContent = timeAgo(c.CreatedAt);
                list.appendChild(timeEl);
            });
        }
        renderAvatars();
    } catch (err) {
        console.error(err);
        list.innerHTML = '<div class="text-danger small">Error loading comments.</div>';
    }
}

async function postComment(postId) {
    const input = document.getElementById(`comment-input-${postId}`);
    const content = input.value.trim();
    if (!content) return;
    
    input.disabled = true;
    try {
        const res = await authFetch(`/api/posts/${postId}/comments`, {
            method: 'POST',
            body: JSON.stringify({ content })
        });
        if (res.ok) {
            input.value = '';
            loadComments(postId);
            // Update count in UI
            const countEl = document.querySelector(`#post-${postId} .comments-stat`);
            if (countEl) {
                const current = parseInt(countEl.textContent) || 0;
                countEl.textContent = `${current + 1} comments`;
            }
        }
    } catch (err) {
        console.error(err);
    } finally {
        input.disabled = false;
    }
}

async function fetchContacts() {
    try {
        const res = await authFetch('/api/users');
        const users = await res.json();
        const list = document.getElementById('contacts-list');
        list.innerHTML = users.length ? '' : '<p style="padding:10px;color:#65676b;font-size:14px;">No other users found.</p>';
        users.forEach(u => {
            const row = document.createElement('div');
            row.className = 'contact-row';
            row.style.cursor = 'pointer';
            row.onclick = () => location.href = `profile.html?id=${u.id}`;
            row.innerHTML = `<div style="position:relative;"><div data-avatar data-name="${u.fullName}" data-url="${u.ProfilePictureUrl || ''}" data-size="36"></div><div class="status-indicator"></div></div><span>${u.fullName}</span>`;
            list.appendChild(row);
        });
        renderAvatars();
    } catch (error) { console.error('Error:', error); }
}

function logout() { localStorage.removeItem('user'); localStorage.removeItem('token'); window.location.href = 'login.html'; }

// Handle Requests
async function fetchRequests() {
    try {
        const res = await authFetch('/api/friend-requests');
        const requests = await res.json();
        const navList = document.getElementById('nav-requests-list');
        if (!navList) return;
        
        const badge = document.querySelector('#requests-btn .badge-count');
        if (requests.length > 0) {
            navList.innerHTML = '';
            if (badge) {
                badge.textContent = requests.length;
                badge.style.display = 'flex';
            }
            requests.forEach(req => {
                const navItem = document.createElement('div');
                navItem.className = 'request-item';
                navItem.innerHTML = `
                    <div data-avatar data-name="${req.requesterName}" data-url="${req.requesterPic || ''}" data-size="40"></div>
                    <div class="request-info">
                        <span class="request-name">${req.requesterName}</span>
                        <div class="request-actions">
                            <button class="btn btn-primary" onclick="handleRequest('${req.id}', 'accept')">Confirm</button>
                            <button class="btn btn-light" onclick="handleRequest('${req.id}', 'reject')">Delete</button>
                        </div>
                    </div>
                `;
                navList.appendChild(navItem);
            });
            renderAvatars();
        } else {
            navList.innerHTML = '<div class="text-center py-3 text-muted">No pending requests</div>';
            if (badge) badge.style.display = 'none';
        }
    } catch (err) { console.error(err); }
}

async function handleRequest(requestId, action) {
    try {
        const res = await authFetch(`/api/friend-requests/${requestId}/${action}`, { method: 'POST' });
        if (res.ok) fetchRequests();
    } catch (err) { console.error(err); }
}

window.likePost = likePost;
window.handleRequest = handleRequest;

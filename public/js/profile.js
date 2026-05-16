const user = JSON.parse(localStorage.getItem('user'));
const token = localStorage.getItem('token');

if (!user || !token) {
    window.location.href = 'login.html';
}

const urlParams = new URLSearchParams(window.location.search);
const profileId = urlParams.get('id') || 'me';
let profileData = null;

async function authFetch(url, options = {}) {
    const headers = { 'Authorization': `Bearer ${token}`, ...options.headers };
    if (options.body && !(options.body instanceof FormData)) headers['Content-Type'] = 'application/json';
    const response = await fetch(url, { ...options, headers });
    if (response.status === 401 || response.status === 403) logout();
    return response;
}

function logout() {
    localStorage.clear();
    window.location.href = 'login.html';
}

// Format Date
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

document.addEventListener('DOMContentLoaded', () => {
    const safeFirstName = user.firstName || 'User';
    const safeLastName = user.lastName || '';
    const fullName = `${safeFirstName} ${safeLastName}`.trim();

    // Navbar & Sidebar Init
    document.getElementById('nav-username').textContent = safeFirstName;
    document.getElementById('sidebar-name').textContent = fullName;

    // Set avatar data on all placeholder avatars (navbar + sidebar)
    document.querySelectorAll('#nav-avatar-container, #sidebar-avatar-container').forEach(el => {
        el.setAttribute('data-name', fullName);
        if (user.ProfilePictureUrl) el.setAttribute('data-url', user.ProfilePictureUrl);
    });
    renderAvatars();

    // Friend Requests Dropdown Toggle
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

    // Fetch data
    loadProfile();
    fetchNavRequests();
});

// Navbar friend request badge
async function fetchNavRequests() {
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
                            <button class="btn btn-primary" onclick="handleNavRequest('${req.id}', 'accept')">Confirm</button>
                            <button class="btn btn-light" onclick="handleNavRequest('${req.id}', 'reject')">Delete</button>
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

async function handleNavRequest(requestId, action) {
    try {
        const res = await authFetch(`/api/friend-requests/${requestId}/${action}`, { method: 'POST' });
        if (res.ok) { fetchNavRequests(); loadProfile(); }
    } catch (err) { console.error(err); }
}

async function loadProfile() {
    document.getElementById('profile-loading').classList.remove('d-none');
    document.getElementById('profile-loading').classList.add('d-flex');
    document.getElementById('profile-content').classList.add('d-none');
    document.getElementById('profile-content').classList.remove('d-block');

    try {
        const res = await authFetch(`/api/users/${profileId}`);
        if (!res.ok) throw new Error('Failed to load profile');
        profileData = await res.json();
        
        renderProfile();
        loadFriends();
        loadPosts();
    } catch (err) {
        console.error(err);
        document.getElementById('profile-loading').innerHTML = '<div class="alert alert-danger">Failed to load profile.</div>';
    }
}

function renderProfile() {
    document.getElementById('profile-loading').classList.remove('d-flex');
    document.getElementById('profile-loading').classList.add('d-none');
    document.getElementById('profile-content').classList.remove('d-none');
    document.getElementById('profile-content').classList.add('d-block');

    const isOwnProfile = profileId === 'me' || profileId === user.id;

    // Header info
    document.getElementById('profile-name').textContent = profileData.fullName || profileData.FullName;
    
    // Avatar - use dedicated img/placeholder instead of data-avatar
    const avatarImg = document.getElementById('profile-avatar-img');
    const avatarPlaceholder = document.getElementById('profile-avatar-placeholder');
    const avatarWrapper = document.getElementById('profile-avatar-wrapper');

    if (profileData.ProfilePictureUrl) {
        avatarImg.src = profileData.ProfilePictureUrl;
        avatarImg.style.display = 'block';
        avatarPlaceholder.style.display = 'none';
    } else {
        avatarImg.style.display = 'none';
        avatarPlaceholder.style.display = 'flex';
        const name = profileData.fullName || profileData.FullName || '';
        const initials = getInitials(name);
        avatarPlaceholder.textContent = initials;
        avatarWrapper.style.backgroundColor = getAvatarColor(name);
    }

    // Sync navbar & sidebar avatars with latest profile picture
    if (isOwnProfile) {
        const picUrl = profileData.ProfilePictureUrl || '';
        const fullName = profileData.fullName || profileData.FullName || '';
        document.querySelectorAll('#nav-avatar-container, #sidebar-avatar-container').forEach(el => {
            el.setAttribute('data-name', fullName);
            el.setAttribute('data-url', picUrl);
        });
        // Update localStorage so other pages show the new avatar too
        user.ProfilePictureUrl = profileData.ProfilePictureUrl || null;
        localStorage.setItem('user', JSON.stringify(user));
        renderAvatars();
    }
    
    // Cover
    if (profileData.CoverPictureUrl) {
        document.getElementById('profile-cover').src = profileData.CoverPictureUrl;
    } else {
        document.getElementById('profile-cover').src = 'https://placehold.co/1200x400/e4e6eb/65676b?text=No+Cover+Photo';
    }

    // Actions & Editing
    const coverActions = document.getElementById('cover-actions');
    const avatarActions = document.getElementById('avatar-actions');
    const createPostContainer = document.getElementById('create-post-container');
    const profileActionsDiv = document.getElementById('profile-actions');
    
    profileActionsDiv.innerHTML = '';

    if (isOwnProfile) {
        coverActions.style.setProperty('display', 'flex', 'important');
        avatarActions.style.setProperty('display', 'flex', 'important');
        createPostContainer.style.display = 'block';
        
        // Populate create post avatar
        document.getElementById('cp-avatar').setAttribute('data-url', profileData.ProfilePictureUrl || '');
        document.getElementById('cp-avatar').setAttribute('data-name', profileData.fullName || profileData.FullName || '');

        if (profileData.CoverPictureUrl) {
            document.getElementById('remove-cover-btn').style.display = 'flex';
            document.getElementById('cover-btn-text').textContent = 'Edit cover photo';
        } else {
            document.getElementById('remove-cover-btn').style.display = 'none';
            document.getElementById('cover-btn-text').textContent = 'Add cover photo';
        }

        // Own Profile Buttons
        profileActionsDiv.innerHTML = `
            <button class="btn btn-primary fw-bold"><i class="fas fa-plus me-1"></i> Add to story</button>
            <button class="btn btn-light fw-bold bg-light text-dark" onclick="openEditModal()"><i class="fas fa-pen me-1"></i> Edit profile</button>
            ${profileData.ProfilePictureUrl ? `<button class="btn btn-light fw-bold bg-light text-dark" onclick="removeProfilePicture()"><i class="fas fa-trash me-1"></i> Remove avatar</button>` : ''}
        `;

        document.getElementById('edit-details-btn').style.display = 'block';
        if (!profileData.Bio) document.getElementById('add-bio-btn').style.display = 'block';

    } else {
        // Other User Profile
        coverActions.style.setProperty('display', 'none', 'important');
        avatarActions.style.setProperty('display', 'none', 'important');
        createPostContainer.style.display = 'none';

        let friendActionHtml = '';
        if (profileData.friendshipStatus === 'none') {
            friendActionHtml = `<button class="btn btn-primary fw-bold" onclick="sendFriendRequest()"><i class="fas fa-user-plus me-1"></i> Add Friend</button>`;
        } else if (profileData.friendshipStatus === 'sent') {
            friendActionHtml = `<button class="btn btn-secondary fw-bold" onclick="cancelFriendRequest()"><i class="fas fa-user-times me-1"></i> Cancel Request</button>`;
        } else if (profileData.friendshipStatus === 'received') {
            friendActionHtml = `
                <button class="btn btn-primary fw-bold" onclick="acceptFriendRequest()"><i class="fas fa-user-check me-1"></i> Confirm</button>
                <button class="btn btn-secondary fw-bold" onclick="rejectFriendRequest()"><i class="fas fa-user-times me-1"></i> Delete</button>
            `;
        } else if (profileData.friendshipStatus === 'friends') {
            friendActionHtml = `<button class="btn btn-secondary fw-bold" onclick="removeFriend()"><i class="fas fa-user-check me-1"></i> Friends <i class="fas fa-caret-down ms-1"></i></button>`;
        }

        profileActionsDiv.innerHTML = `
            ${friendActionHtml}
            <button class="btn btn-light fw-bold bg-light text-dark"><i class="fab fa-facebook-messenger me-1"></i> Message</button>
        `;
    }

    // Details logic
    if (profileData.Bio) {
        document.getElementById('profile-bio-container').style.display = 'block';
        document.getElementById('profile-bio').textContent = profileData.Bio;
    }
    if (profileData.Work) {
        document.getElementById('profile-work-container').style.display = 'block';
        document.getElementById('profile-work').textContent = profileData.Work;
    }
    if (profileData.Education) {
        document.getElementById('profile-education-container').style.display = 'block';
        document.getElementById('profile-education').textContent = profileData.Education;
    }
    if (profileData.Location) {
        document.getElementById('profile-location-container').style.display = 'block';
        document.getElementById('profile-location').textContent = profileData.Location;
    }

    renderAvatars();
}

async function loadFriends() {
    try {
        const res = await authFetch(`/api/users/${profileId}/friends`);
        const friends = await res.json();
        
        // Update counts
        const countText = `${friends.length} friend${friends.length !== 1 ? 's' : ''}`;
        document.getElementById('profile-friends-count').textContent = countText;
        document.getElementById('sidebar-friends-count').textContent = countText;

        // Render stacked avatars (top section)
        const stackedAvatarsRow = document.getElementById('profile-friends-avatars');
        stackedAvatarsRow.innerHTML = '';
        friends.slice(0, 8).forEach(f => {
            stackedAvatarsRow.innerHTML += `<div data-avatar data-name="${f.FullName || f.fullName}" data-url="${f.ProfilePictureUrl || ''}" data-size="32" class="friend-stacked-avatar" style="width: 32px; height: 32px; border-radius: 50%; cursor: pointer;" onclick="location.href='profile.html?id=${f.id}'"></div>`;
        });
        if (friends.length > 8) {
            stackedAvatarsRow.innerHTML += `<div class="friend-more-dot" onclick="location.href='friends.html'"><i class="fas fa-ellipsis-h"></i></div>`;
        }

        // Render grid avatars (sidebar section)
        const grid = document.getElementById('sidebar-friends-grid');
        grid.innerHTML = '';
        if (friends.length === 0) {
            grid.innerHTML = `<div class="col-12 text-muted text-center py-2">No friends to show.</div>`;
        } else {
            friends.slice(0, 9).forEach(f => {
                const name = f.FullName || f.fullName || 'User';
                grid.innerHTML += `
                    <div class="col-4 mb-2" style="cursor: pointer;" onclick="location.href='profile.html?id=${f.id}'">
                        <div class="friend-grid-item text-center">
                            <div data-avatar data-name="${name}" data-url="${f.ProfilePictureUrl || ''}" data-size="100" data-class="rounded-3 w-100 mb-1" style="aspect-ratio: 1/1; overflow: hidden;"></div>
                            <span class="fw-bold d-block lh-1 small text-dark text-truncate" title="${name}">${name}</span>
                        </div>
                    </div>
                `;
            });
        }
        
        renderAvatars();
    } catch (err) { console.error(err); }
}

async function loadPosts() {
    try {
        const res = await authFetch('/api/posts');
        let posts = await res.json();
        
        // Filter for specific user
        const targetUserId = profileId === 'me' ? user.id : profileId;
        posts = posts.filter(p => p.AuthorId === targetUserId);

        const list = document.getElementById('user-posts-list');
        list.innerHTML = '';
        posts.forEach(p => {
            const el = document.createElement('div');
            el.className = 'fb-post card-fb mb-3';
            el.id = `post-${p.Id}`;
            const name = `${p.firstName} ${p.lastName}`;
            
            let privacyIcon = '<i class="fas fa-globe-americas"></i>';
            if (p.Privacy === 'Friends') privacyIcon = '<i class="fas fa-user-friends"></i>';
            if (p.Privacy === 'Only me') privacyIcon = '<i class="fas fa-lock"></i>';
            
            el.innerHTML = `
                <div class="post-header mb-2 d-flex justify-content-between">
                    <div style="display: flex; gap: 10px; align-items: center;">
                        <div data-avatar data-name="${name}" data-url="${p.authorPic || ''}" data-size="40"></div>
                        <div class="post-author-info">
                            <h4 class="m-0 fs-6 fw-bold">${name}</h4>
                            <div class="post-time" style="color: #65676b; font-size: 13px; display: flex; align-items: center; gap: 4px;">
                                ${timeAgo(p.CreatedAt)}
                                <span>&middot;</span>
                                <span>${privacyIcon}</span>
                            </div>
                        </div>
                    </div>
                    <i class="fas fa-ellipsis-h" style="color: #65676b; cursor: pointer;"></i>
                </div>
                <div class="post-content px-0 mb-2">${p.Content}</div>
                ${p.MediaUrl ? `
                    <div class="post-media-container rounded mb-2">
                        ${p.MediaType === 'video' 
                            ? `<video src="${p.MediaUrl}" controls class="w-100"></video>` 
                            : `<img src="${p.MediaUrl}" class="w-100 rounded">`}
                    </div>
                ` : ''}
                <div class="post-stats py-2 d-flex justify-content-between border-bottom">
                    <div class="likes-stat">
                        ${p.likesCount > 0 ? `<i class="fas fa-thumbs-up" style="color: #1877f2; margin-right: 5px;"></i> ${p.likesCount}` : ''}
                    </div>
                    <div class="comments-stat text-muted small" style="cursor: pointer;" onclick="toggleComments('${p.Id}')">${p.commentsCount || 0} comments</div>
                </div>
                <div class="post-actions d-flex justify-content-around py-1">
                    <button class="action-btn border-0 bg-transparent flex-grow-1 ${p.isLiked ? 'active' : ''}" onclick="likePost('${p.Id}')">
                        <i class="${p.isLiked ? 'fas' : 'far'} fa-thumbs-up"></i> Like
                    </button>
                    <button class="action-btn border-0 bg-transparent flex-grow-1" onclick="toggleComments('${p.Id}')"><i class="far fa-comment"></i> Comment</button>
                    <button class="action-btn border-0 bg-transparent flex-grow-1"><i class="fas fa-share"></i> Share</button>
                </div>

                <!-- Comment Section -->
                <div class="post-comments-section" id="comments-section-${p.Id}" style="display: none;">
                    <div class="add-comment-container d-flex gap-2 align-items-center mt-2 mb-3">
                        <div data-avatar data-name="${user.fullName}" data-url="${user.ProfilePictureUrl || ''}" data-size="32"></div>
                        <div class="comment-input-wrapper flex-grow-1 bg-light rounded-pill px-3 py-1">
                            <input type="text" id="comment-input-${p.Id}" class="border-0 bg-transparent w-100" style="outline: none; font-size: 14px;" placeholder="Write a comment..." onkeydown="if(event.key === 'Enter') postComment('${p.Id}')">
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
                el.className = 'comment-item d-flex gap-2 mb-2';
                el.innerHTML = `
                    <div data-avatar data-name="${c.fullName}" data-url="${c.authorPic || ''}" data-size="32" style="cursor: pointer;" onclick="location.href='profile.html?id=${c.AuthorId}'"></div>
                    <div class="comment-bubble bg-light px-3 py-2 rounded-4" style="max-width: 85%;">
                        <span class="comment-author fw-bold small d-block" style="cursor: pointer;" onclick="location.href='profile.html?id=${c.AuthorId}'">${c.fullName}</span>
                        <div class="comment-text small">${c.Content}</div>
                    </div>
                `;
                list.appendChild(el);
                
                const timeEl = document.createElement('div');
                timeEl.className = 'comment-time text-muted extra-small ms-5 mt-n1 mb-2';
                timeEl.style.fontSize = '11px';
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

// Media Uploads
document.getElementById('upload-avatar').addEventListener('change', async (e) => {
    const file = e.target.files[0];
    if (!file) return;
    const fd = new FormData(); fd.append('image', file);
    const res = await authFetch('/api/users/profile-picture', { method: 'PUT', body: fd });
    if (res.ok) {
        const data = await res.json();
        user.ProfilePictureUrl = data.url;
        localStorage.setItem('user', JSON.stringify(user));
        loadProfile();
    }
});

document.getElementById('upload-cover').addEventListener('change', async (e) => {
    const file = e.target.files[0];
    if (!file) return;
    const fd = new FormData(); fd.append('image', file);
    const res = await authFetch('/api/users/cover-picture', { method: 'PUT', body: fd });
    if (res.ok) loadProfile();
});

// Remove Profile Picture
async function removeProfilePicture() {
    if (!confirm('Remove your profile picture?')) return;
    const res = await authFetch('/api/users/profile-picture', { method: 'DELETE' });
    if (res.ok) {
        user.ProfilePictureUrl = null;
        localStorage.setItem('user', JSON.stringify(user));
        loadProfile();
    }
}

// Remove Cover Picture
async function removeCoverPicture() {
    if (!confirm('Remove your cover photo?')) return;
    const res = await authFetch('/api/users/cover-picture', { method: 'DELETE' });
    if (res.ok) loadProfile();
}

// Wire up the remove cover button
document.getElementById('remove-cover-btn').addEventListener('click', removeCoverPicture);

// Edit Profile Modal
function openEditModal() {
    document.getElementById('edit-bio').value = profileData.Bio || '';
    document.getElementById('edit-location').value = profileData.Location || '';
    document.getElementById('edit-work').value = profileData.Work || '';
    document.getElementById('edit-education').value = profileData.Education || '';
    document.getElementById('edit-profile-modal').style.display = 'flex';
}

function closeEditModal() {
    document.getElementById('edit-profile-modal').style.display = 'none';
}

async function saveProfile() {
    const bio = document.getElementById('edit-bio').value;
    const location = document.getElementById('edit-location').value;
    const work = document.getElementById('edit-work').value;
    const education = document.getElementById('edit-education').value;

    const res = await authFetch('/api/users/profile', {
        method: 'PUT',
        body: JSON.stringify({ bio, location, work, education })
    });
    if (res.ok) {
        closeEditModal();
        loadProfile();
    }
}

// Friend Actions
async function sendFriendRequest() {
    await authFetch('/api/friend-requests', { method: 'POST', body: JSON.stringify({ receiverId: profileData.id }) });
    loadProfile();
}
async function acceptFriendRequest() {
    await authFetch(`/api/friend-requests/${profileData.friendshipId}/accept`, { method: 'POST' });
    loadProfile();
}
async function rejectFriendRequest() {
    await authFetch(`/api/friend-requests/${profileData.friendshipId}/reject`, { method: 'POST' });
    loadProfile();
}
async function cancelFriendRequest() { rejectFriendRequest(); }
async function removeFriend() { rejectFriendRequest(); }

// Expose functions for inline onclick handlers
window.removeProfilePicture = removeProfilePicture;
window.removeCoverPicture = removeCoverPicture;
window.openEditModal = openEditModal;
window.closeEditModal = closeEditModal;
window.saveProfile = saveProfile;
window.sendFriendRequest = sendFriendRequest;
window.acceptFriendRequest = acceptFriendRequest;
window.rejectFriendRequest = rejectFriendRequest;
window.cancelFriendRequest = cancelFriendRequest;
window.removeFriend = removeFriend;
window.handleNavRequest = handleNavRequest;

async function fetchContacts() {
    try {
        const res = await authFetch('/api/users');
        const users = await res.json();
        const list = document.getElementById('contacts-list');
        if (!list) return;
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

// Call on load
fetchContacts();

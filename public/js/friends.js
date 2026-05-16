const user = JSON.parse(localStorage.getItem('user'));
const token = localStorage.getItem('token');

if (!user || !token) window.location.href = 'login.html';

async function authFetch(url, options = {}) {
    const headers = { 'Authorization': `Bearer ${token}`, ...options.headers };
    if (options.body && !(options.body instanceof FormData)) headers['Content-Type'] = 'application/json';
    const response = await fetch(url, { ...options, headers });
    
    if (response.status === 401 || response.status === 403) logout();
    
    // Check if response is JSON
    const contentType = response.headers.get("content-type");
    if (contentType && contentType.indexOf("application/json") !== -1) {
        return response;
    } else {
        const text = await response.text();
        console.error(`Expected JSON but received ${contentType}. Status: ${response.status}`);
        if (response.status === 404) {
            console.error("The API route was not found. PLEASE RESTART YOUR SERVER (npm start).");
        }
        throw new Error("Invalid response from server");
    }
}

document.addEventListener('DOMContentLoaded', async () => {
    // Check if server is running the latest code
    try {
        const health = await fetch('/api/health');
        const data = await health.json();
        console.log("Server Health Check:", data.status, "at", data.time);
    } catch (e) {
        console.error("CRITICAL: Server is not responding correctly. Please RESTART npm start.");
    }

    const fullName = `${user.firstName} ${user.lastName || ''}`.trim();
    document.getElementById('nav-username').textContent = user.firstName;
    document.getElementById('sidebar-name').textContent = fullName;
    
    document.querySelectorAll('[data-avatar]').forEach(el => {
        el.setAttribute('data-name', fullName);
        if (user.ProfilePictureUrl) el.setAttribute('data-url', user.ProfilePictureUrl);
    });
    renderAvatars();

    // Dropdown Logic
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

    fetchRequests();
    fetchSuggestions();
    fetchContacts();
});

async function fetchRequests() {
    try {
        const res = await authFetch('/api/friend-requests');
        const requests = await res.json();
        const section = document.getElementById('requests-section');
        const list = document.getElementById('requests-list');
        const navList = document.getElementById('nav-requests-list');
        
        if (requests.length > 0) {
            section.style.display = 'block';
            list.innerHTML = '';
            if(navList) navList.innerHTML = '';
            
            // Update badge
            const badge = document.querySelector('#requests-btn .badge-count');
            if (badge) {
                badge.textContent = requests.length;
                badge.style.display = 'flex';
            }

            requests.forEach(req => {
                // Render for Main Grid
                const card = document.createElement('div');
                card.className = 'friend-card';
                card.innerHTML = `
                    <div class="friend-card-cover"></div>
                    <div class="friend-card-body">
                        <div class="friend-card-avatar-wrapper">
                            <div data-avatar data-name="${req.requesterName}" data-url="${req.requesterPic || ''}" data-size="80" class="border border-4 border-white"></div>
                        </div>
                        <span class="friend-name">${req.requesterName}</span>
                        <span class="friend-mutual">Pending request</span>
                        <button class="btn-full btn-confirm" onclick="handleRequest('${req.id}', 'accept')">Confirm</button>
                        <button class="btn-full btn-delete" onclick="handleRequest('${req.id}', 'reject')">Delete</button>
                    </div>
                `;
                list.appendChild(card);
                
                // Render for Nav Dropdown
                if (navList) {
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
                }

            });
        } else {
            section.style.display = 'none';
            if(navList) navList.innerHTML = '<div class="text-center py-3 text-muted">No pending requests</div>';
            const badge = document.querySelector('#requests-btn .badge-count');
            if(badge) badge.style.display = 'none';
        }
        renderAvatars();
    } catch (err) { console.error(err); }
}

async function fetchSuggestions() {
    try {
        const res = await authFetch('/api/users');
        const users = await res.json();
        const list = document.getElementById('suggestions-list');
        list.innerHTML = '';
        
        const suggestions = users.filter(u => !u.status || u.status === 'none' || u.status === 'sent');
        
        if (suggestions.length === 0) {
            list.innerHTML = '<p style="color:#65676b; padding: 20px;">No suggestions at the moment.</p>';
            return;
        }

        suggestions.forEach(u => {
            const card = document.createElement('div');
            card.className = 'friend-card';
            
            let actionButton = '';
            if (u.status === 'sent') {
                actionButton = `<button class="btn-full btn-requested" disabled><i class="fas fa-check"></i> Requested</button>`;
            } else {
                actionButton = `<button class="btn-full btn-confirm" onclick="sendRequest('${u.id}')"><i class="fas fa-user-plus"></i> Add Friend</button>`;
            }

            card.innerHTML = `
                <div class="friend-card-cover">
                    ${u.CoverPictureUrl ? `<img src="${u.CoverPictureUrl}">` : ''}
                </div>
                <div class="friend-card-body">
                    <div class="friend-card-avatar-wrapper">
                        <div data-avatar data-name="${u.fullName}" data-url="${u.ProfilePictureUrl || ''}" data-size="80" class="border border-4 border-white"></div>
                    </div>
                    <span class="friend-name">${u.fullName}</span>
                    <span class="friend-mutual">People you may know</span>
                    ${actionButton}
                    <button class="btn-full btn-delete">Remove</button>
                </div>
            `;
            list.appendChild(card);
        });
        renderAvatars();
    } catch (err) { console.error(err); }
}

async function handleRequest(requestId, action) {
    try {
        const res = await authFetch(`/api/friend-requests/${requestId}/${action}`, { method: 'POST' });
        if (res.ok) { fetchRequests(); fetchSuggestions(); fetchContacts(); }
    } catch (err) { console.error(err); }
}

async function sendRequest(receiverId) {
    try {
        const res = await authFetch('/api/friend-requests', {
            method: 'POST',
            body: JSON.stringify({ receiverId })
        });
        if (res.ok) fetchSuggestions();
    } catch (err) { console.error(err); }
}

async function fetchContacts() {
    try {
        const res = await authFetch('/api/users');
        const users = await res.json();
        const list = document.getElementById('contacts-list');
        const friends = users.filter(u => u.status === 'accepted');
        list.innerHTML = friends.length ? '' : '<p style="padding:10px;color:#65676b;font-size:14px;">No friends yet.</p>';
        friends.forEach(u => {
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

window.handleRequest = handleRequest;
window.sendRequest = sendRequest;

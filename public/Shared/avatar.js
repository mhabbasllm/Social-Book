const AVATAR_COLORS = [
    '#1abc9c', '#2ecc71', '#3498db', '#9b59b6', '#34495e',
    '#16a085', '#27ae60', '#2980b9', '#8e44ad', '#2c3e50',
    '#f1c40f', '#e67e22', '#e74c3c', '#95a5a6', '#f39c12',
    '#d35400', '#c0392b', '#7f8c8d'
];

function getAvatarColor(name) {
    if (!name) return '#dddfe2';
    let hash = 0;
    for (let i = 0; i < name.length; i++) {
        hash = name.charCodeAt(i) + ((hash << 5) - hash);
    }
    const index = Math.abs(hash % AVATAR_COLORS.length);
    return AVATAR_COLORS[index];
}

function getInitials(name) {
    if (!name) return '';
    const parts = name.trim().split(' ');
    if (parts.length === 1) {
        return parts[0].charAt(0).toUpperCase();
    }
    return (parts[0].charAt(0) + parts[parts.length - 1].charAt(0)).toUpperCase();
}

/**
 * Creates an avatar element.
 * @param {Object} options - { url, name, size, className }
 */
function createAvatar({ url, name, size = 40, className = '' }) {
    if (url) {
        const img = document.createElement('img');
        img.src = url;
        img.alt = name || 'Avatar';
        img.className = `app-avatar ${className}`;
        img.style.width = `${size}px`;
        img.style.height = `${size}px`;
        return img;
    } else {
        const div = document.createElement('div');
        div.className = `app-avatar avatar-placeholder ${className}`;
        div.style.width = `${size}px`;
        div.style.height = `${size}px`;
        div.style.backgroundColor = getAvatarColor(name);
        div.style.fontSize = `${size * 0.4}px`;
        
        if (name) {
            div.textContent = getInitials(name);
        } else {
            div.innerHTML = `<i class="fas fa-user-circle" style="font-size: ${size * 0.8}px;"></i>`;
        }
        return div;
    }
}

// Global helper to replace marked elements with avatars
function renderAvatars() {
    document.querySelectorAll('[data-avatar]').forEach(el => {
        const url = el.getAttribute('data-url');
        const name = el.getAttribute('data-name');
        const size = parseInt(el.getAttribute('data-size')) || 40;
        const className = el.getAttribute('data-class') || '';
        
        const avatar = createAvatar({ url, name, size, className });
        el.innerHTML = '';
        el.appendChild(avatar);
    });
}
// Global Search Logic
document.addEventListener('DOMContentLoaded', () => {
    const searchInput = document.getElementById('global-search-input');
    const resultsDropdown = document.getElementById('search-results-dropdown');
    const resultsList = document.getElementById('search-results-list');

    if (!searchInput || !resultsDropdown || !resultsList) return;

    let searchTimeout;

    searchInput.addEventListener('input', (e) => {
        const query = e.target.value.trim();
        clearTimeout(searchTimeout);

        if (query.length < 2) {
            resultsDropdown.style.display = 'none';
            return;
        }

        searchTimeout = setTimeout(async () => {
            try {
                const token = localStorage.getItem('token');
                if (!token) return;

                // Search Users
                const userRes = await fetch(`/api/search/users?q=${encodeURIComponent(query)}`, {
                    headers: { 'Authorization': `Bearer ${token}` }
                });
                const users = await userRes.json();

                // Search Posts (Mock or real if implemented)
                // For now, let's just focus on Users but prepare for Posts
                
                resultsList.innerHTML = '';
                const container = document.createElement('div');
                container.className = 'search-results-container';

                if (users.length > 0) {
                    const header = document.createElement('div');
                    header.className = 'search-section-header';
                    header.textContent = 'People';
                    container.appendChild(header);

                    users.forEach(u => {
                        const item = document.createElement('div');
                        item.className = 'search-result-item';
                        item.onclick = () => {
                            location.href = `profile.html?id=${u.id}`;
                            resultsDropdown.style.display = 'none';
                        };
                        
                        item.innerHTML = `
                            <div data-avatar data-name="${u.fullName}" data-url="${u.ProfilePictureUrl || ''}" data-size="36"></div>
                            <div class="d-flex flex-column">
                                <span class="search-result-name">${u.fullName}</span>
                                <span class="search-result-meta">View Profile</span>
                            </div>
                        `;
                        container.appendChild(item);
                    });
                }

                if (users.length === 0) {
                    container.innerHTML = '<div class="p-4 text-muted small text-center">No results found for "' + query + '"</div>';
                }

                resultsList.appendChild(container);
                renderAvatars();
                resultsDropdown.style.display = 'block';
            } catch (err) {
                console.error('Search error:', err);
            }
        }, 300);
    });

    document.addEventListener('click', (e) => {
        if (searchInput && resultsDropdown && !searchInput.contains(e.target) && !resultsDropdown.contains(e.target)) {
            resultsDropdown.style.display = 'none';
        }
    });
});

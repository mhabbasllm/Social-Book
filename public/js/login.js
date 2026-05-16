document.getElementById('login-form').addEventListener('submit', async (e) => {
    e.preventDefault();

    const email = document.getElementById('email').value;
    const password = document.getElementById('password').value;
    const alertBox = document.getElementById('login-alert');

    try {
        const response = await fetch('/api/login', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ email, password })
        });

        const data = await response.json();

        if (response.ok) {
            localStorage.setItem('user', JSON.stringify(data.user));
            localStorage.setItem('token', data.token); // Save JWT
            alertBox.className = 'alert alert-success';
            alertBox.textContent = 'Login successful! Redirecting...';
            alertBox.style.display = 'block';
            setTimeout(() => {
                window.location.href = 'index.html';
            }, 1500);
        } else {
            alertBox.className = 'alert alert-error';
            alertBox.textContent = data.error || 'Login failed';
            alertBox.style.display = 'block';
        }
    } catch (error) {
        console.error('Error:', error);
        alertBox.className = 'alert alert-error';
        alertBox.textContent = 'Something went wrong. Please try again.';
        alertBox.style.display = 'block';
    }
});

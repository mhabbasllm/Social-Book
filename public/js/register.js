// Populate Days
const birthDay = document.getElementById('birthDay');
for (let i = 1; i <= 31; i++) {
    const option = document.createElement('option');
    option.value = i;
    option.textContent = i;
    birthDay.appendChild(option);
}

// Populate Years
const birthYear = document.getElementById('birthYear');
const currentYear = new Date().getFullYear();
for (let i = currentYear; i >= 1905; i--) {
    const option = document.createElement('option');
    option.value = i;
    option.textContent = i;
    birthYear.appendChild(option);
}

document.getElementById('register-form').addEventListener('submit', async (e) => {
    e.preventDefault();

    const firstName = document.getElementById('firstName').value;
    const lastName = document.getElementById('lastName').value;
    const email = document.getElementById('reg-email').value;
    const password = document.getElementById('reg-password').value;
    const birthDayVal = document.getElementById('birthDay').value;
    const birthMonthVal = document.getElementById('birthMonth').value;
    const birthYearVal = document.getElementById('birthYear').value;
    const gender = document.querySelector('input[name="gender"]:checked')?.value;

    const alertBox = document.getElementById('register-alert');

    try {
        const response = await fetch('/api/register', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
                firstName,
                lastName,
                email,
                password,
                birthDay: birthDayVal,
                birthMonth: birthMonthVal,
                birthYear: birthYearVal,
                gender
            })
        });

        const data = await response.json();

        if (response.ok) {
            alertBox.className = 'alert alert-success';
            alertBox.textContent = 'Account created successfully! You can now log in.';
            alertBox.style.display = 'block';
            setTimeout(() => {
                window.location.href = 'login.html';
            }, 2000);
        } else {
            alertBox.className = 'alert alert-error';
            alertBox.textContent = data.error || 'Registration failed';
            alertBox.style.display = 'block';
        }
    } catch (error) {
        console.error('Error:', error);
        alertBox.className = 'alert alert-error';
        alertBox.textContent = 'Something went wrong. Please try again.';
        alertBox.style.display = 'block';
    }
});

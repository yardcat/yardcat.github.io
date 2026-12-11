const form = document.getElementById('login-form');
const password = document.getElementById('password');
const button = form.querySelector('button');
const status = document.getElementById('login-error');
button.disabled = false;

form.addEventListener('submit', async event => {
  event.preventDefault();
  button.disabled = true;
  status.textContent = '';
  try {
    const response = await fetch('/admin/login', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ password: password.value }),
    });
    if (!response.ok) {
      const result = await response.json();
      throw new Error(result.error ?? '登录失败。');
    }
    location.replace('/admin/');
  } catch (error) {
    status.textContent = error.message;
    button.disabled = false;
    password.focus();
    password.select();
  }
});

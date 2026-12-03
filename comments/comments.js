const form = document.querySelector('#comment-form');
const fields = document.querySelector('#comment-fields');
const formStatus = document.querySelector('#form-status');
const list = document.querySelector('#comment-list');
const listStatus = document.querySelector('#list-status');
const retry = document.querySelector('#retry');
const commentsApi = window.location.origin === 'https://yardcat.github.io'
  ? 'https://yardcat-comments.cssly.workers.dev/api/comments'
  : '/api/comments';
const formatter = new Intl.DateTimeFormat('zh-CN', { dateStyle: 'medium', timeStyle: 'short' });
let listRequest;

async function requestComments(options) {
  const response = await fetch(commentsApi, options);
  const data = await response.json();
  if (!response.ok) throw new Error(data.error);
  return data;
}

function renderComment(comment) {
  const item = document.createElement('li');
  const meta = document.createElement('div');
  meta.className = 'comment-meta';
  const name = document.createElement('strong');
  name.textContent = comment.name;
  const time = document.createElement('time');
  time.dateTime = comment.created_at;
  time.textContent = formatter.format(new Date(comment.created_at));
  meta.append(name, time);
  const content = document.createElement('p');
  content.className = 'comment-content';
  content.textContent = comment.content;
  item.append(meta, content);
  return item;
}

async function loadComments() {
  listRequest?.abort();
  const controller = new AbortController();
  listRequest = controller;
  listStatus.textContent = '正在加载留言…';
  retry.hidden = true;
  try {
    const { comments } = await requestComments({ signal: controller.signal });
    if (controller.signal.aborted) return;
    list.replaceChildren(...comments.map(renderComment));
    listStatus.textContent = comments.length ? '' : '还没有留言。';
  } catch {
    if (controller.signal.aborted) return;
    listStatus.textContent = '暂时无法加载留言。';
    retry.hidden = false;
  }
}

form.addEventListener('submit', async (event) => {
  event.preventDefault();
  const data = new FormData(form);
  const name = data.get('name').trim();
  const content = data.get('content').trim();
  if (!name || !content) {
    formStatus.textContent = '请填写昵称和留言。';
    formStatus.toggleAttribute('data-error', true);
    form.elements.namedItem(name ? 'content' : 'name').focus();
    return;
  }

  fields.disabled = true;
  formStatus.removeAttribute('data-error');
  formStatus.textContent = '正在发表…';
  try {
    await requestComments({
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ name, content }),
    });
    form.elements.namedItem('content').value = '';
    formStatus.textContent = '留言已发表。';
    void loadComments();
  } catch {
    formStatus.toggleAttribute('data-error', true);
    formStatus.textContent = '暂时无法发表留言，请稍后重试。';
  } finally {
    fields.disabled = false;
  }
});

retry.addEventListener('click', loadComments);
fields.disabled = false;
void loadComments();

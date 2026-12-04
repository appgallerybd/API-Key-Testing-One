import { createClient } from 'https://cdn.jsdelivr.net/npm/@supabase/supabase-js@2/+esm';

/* ====== এখানে আপনার তথ্য বসান ====== */
const SUPABASE_URL = 'https://mtxmfihizvlhjvnpyifp.supabase.co';
const SUPABASE_KEY = 'sb_publishable_PGGTfRsVjXkwAp2cb1uSsg_jtZzeXMe';
/* ================================== */

const sb = createClient(SUPABASE_URL, SUPABASE_KEY);
const $ = (id) => document.getElementById(id);

let posts = [];
let editingId = null;
let filter = 'all';

const esc = (s = '') =>
  String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

const toBn = (n) => String(n).replace(/\d/g, (d) => '০১২৩৪৫৬৭৮৯'[d]);
const fmtDate = (d) => new Date(d).toLocaleDateString('bn-BD', { day: 'numeric', month: 'long', year: 'numeric' });

function toast(msg, bad = false) {
  const t = $('toast');
  t.textContent = msg;
  t.className = 'toast show' + (bad ? ' bad' : '');
  clearTimeout(toast.t);
  toast.t = setTimeout(() => (t.className = 'toast'), 2600);
}

/* ---------- অথেনটিকেশন ---------- */
function showView(session) {
  $('loginView').classList.toggle('hidden', !!session);
  $('appView').classList.toggle('hidden', !session);
  if (session) loadPosts();
}

sb.auth.getSession().then(({ data }) => showView(data.session));
sb.auth.onAuthStateChange((_e, session) => showView(session));

$('loginForm').addEventListener('submit', async (e) => {
  e.preventDefault();
  const btn = $('loginBtn');
  btn.disabled = true;
  $('loginError').textContent = '';
  const { error } = await sb.auth.signInWithPassword({
    email: $('email').value.trim(),
    password: $('password').value,
  });
  btn.disabled = false;
  if (error) $('loginError').textContent = 'ইমেইল বা পাসওয়ার্ড সঠিক নয়।';
});

$('logoutBtn').addEventListener('click', () => sb.auth.signOut());

/* ---------- ডেটা লোড ও দেখানো ---------- */
async function loadPosts() {
  const { data, error } = await sb.from('posts').select('*').order('created_at', { ascending: false });
  if (error) return toast('পোস্ট লোড করা যায়নি', true);
  posts = data;
  render();
}

function render() {
  $('statTotal').textContent = toBn(posts.length);
  $('statLive').textContent = toBn(posts.filter((p) => p.is_published).length);
  $('statDraft').textContent = toBn(posts.filter((p) => !p.is_published).length);

  const q = $('search').value.trim().toLowerCase();
  const rows = posts.filter((p) => {
    if (filter === 'live' && !p.is_published) return false;
    if (filter === 'draft' && p.is_published) return false;
    return !q || (p.title + ' ' + (p.content || '')).toLowerCase().includes(q);
  });

  $('list').innerHTML = rows.length
    ? rows.map((p) => `
      <article class="item">
        <h3>${esc(p.title)}</h3>
        ${p.content ? `<p>${esc(p.content)}</p>` : ''}
        <div class="meta">
          <span class="badge ${p.is_published ? 'live' : 'draft'}">${p.is_published ? 'প্রকাশিত' : 'খসড়া'}</span>
          <span>${fmtDate(p.created_at)}</span>
        </div>
        <div class="actions">
          <button class="btn ghost small" data-act="edit" data-id="${p.id}">এডিট করুন</button>
          <button class="btn ghost small" data-act="toggle" data-id="${p.id}">${p.is_published ? 'খসড়ায় নিন' : 'প্রকাশ করুন'}</button>
          <button class="btn ghost small danger" data-act="del" data-id="${p.id}">মুছে ফেলুন</button>
        </div>
      </article>`).join('')
    : `<p class="empty">${posts.length ? 'কিছু পাওয়া যায়নি।' : 'এখনো কোনো পোস্ট নেই। উপরের ফর্মে প্রথম পোস্টটি লিখুন।'}</p>`;
}

/* ---------- সংরক্ষণ / এডিট ---------- */
function resetForm() {
  editingId = null;
  $('postForm').reset();
  $('isPublished').checked = true;
  $('formTitle').textContent = 'নতুন পোস্ট লিখুন';
  $('saveBtn').textContent = 'প্রকাশ করুন';
  $('cancelBtn').classList.add('hidden');
}

$('postForm').addEventListener('submit', async (e) => {
  e.preventDefault();
  const btn = $('saveBtn');
  btn.disabled = true;
  const payload = {
    title: $('title').value.trim(),
    content: $('content').value.trim(),
    is_published: $('isPublished').checked,
  };
  const { error } = editingId
    ? await sb.from('posts').update(payload).eq('id', editingId)
    : await sb.from('posts').insert(payload);
  btn.disabled = false;
  if (error) return toast('সংরক্ষণ করা যায়নি: ' + error.message, true);
  toast(editingId ? 'পরিবর্তন সংরক্ষিত হয়েছে' : payload.is_published ? 'প্রকাশিত হয়েছে' : 'খসড়া সংরক্ষিত হয়েছে');
  resetForm();
  loadPosts();
});

$('cancelBtn').addEventListener('click', resetForm);

/* ---------- তালিকার বাটন ---------- */
$('list').addEventListener('click', async (e) => {
  const btn = e.target.closest('button[data-act]');
  if (!btn) return;
  const post = posts.find((p) => p.id === btn.dataset.id);
  if (!post) return;

  if (btn.dataset.act === 'edit') {
    editingId = post.id;
    $('title').value = post.title;
    $('content').value = post.content || '';
    $('isPublished').checked = post.is_published;
    $('formTitle').textContent = 'পোস্ট এডিট করুন';
    $('saveBtn').textContent = 'পরিবর্তন সংরক্ষণ করুন';
    $('cancelBtn').classList.remove('hidden');
    $('editor').scrollIntoView({ behavior: 'smooth', block: 'start' });
  }

  if (btn.dataset.act === 'toggle') {
    const { error } = await sb.from('posts').update({ is_published: !post.is_published }).eq('id', post.id);
    if (error) return toast('পরিবর্তন করা যায়নি', true);
    toast(post.is_published ? 'খসড়ায় নেওয়া হয়েছে' : 'প্রকাশিত হয়েছে');
    loadPosts();
  }

  if (btn.dataset.act === 'del') {
    if (!confirm('এই পোস্টটি স্থায়ীভাবে মুছে ফেলবেন?')) return;
    const { error } = await sb.from('posts').delete().eq('id', post.id);
    if (error) return toast('মুছে ফেলা যায়নি', true);
    toast('মুছে ফেলা হয়েছে');
    if (editingId === post.id) resetForm();
    loadPosts();
  }
});

/* ---------- ফিল্টার ও সার্চ ---------- */
$('chips').addEventListener('click', (e) => {
  const c = e.target.closest('.chip');
  if (!c) return;
  filter = c.dataset.filter;
  document.querySelectorAll('.chip').forEach((x) => x.classList.toggle('active', x === c));
  render();
});
$('search').addEventListener('input', render);

/**********************
 Simple SmartTU prototype logic (frontend-only)
 - login + role-based redirect
 - student: create submissions (delegation, konversi)
 - TU/Kasubag/Kadep dashboards: approve/reject flow
 Data stored in localStorage under keys:
 - loggedUser
 - smarttu_submissions_v1 (array)
**********************/

/* ---- dummy users ---- */
const users = [
  { username: "202210001", password: "mahasiswa", role: "mahasiswa", name: "Mahasiswa A", user_id: 1 },
  { username: "tu123", password: "stafftu", role: "tu", name: "Staff TU", user_id: 101 },
  { username: "kasubag1", password: "kasubag", role: "kasubag", name: "Kasubag Akad", user_id: 201 },
  { username: "kadep01", password: "kadep", role: "kadep", name: "Kadep", user_id: 301 }
];

/* ---- storage helpers ---- */
const KEY = 'smarttu_submissions_v1';
function loadSubmissions(){ return JSON.parse(localStorage.getItem(KEY) || '[]'); }
function saveSubmissions(list){ localStorage.setItem(KEY, JSON.stringify(list)); }

/* ---- login page logic ---- */
(function initLogin(){
  const btnLogin = document.getElementById('btnLogin');
  const btnClear = document.getElementById('btnClear');
  const errEl = document.getElementById('error');

  if(btnLogin){
    btnLogin.addEventListener('click', ()=>{
      errEl.innerText = '';
      const username = document.getElementById('username').value.trim();
      const password = document.getElementById('password').value;
      const match = users.find(u => u.username === username && u.password === password);
      if(!match){ errEl.innerText = 'Username atau password salah!'; return; }
      // save logged user
      localStorage.setItem('loggedUser', JSON.stringify(match));
      // redirect
      if(match.role === 'mahasiswa') window.location.href = 'index.html';
      if(match.role === 'tu') window.location.href = 'dashboard_tu.html';
      if(match.role === 'kasubag') window.location.href = 'dashboard_kasubag.html';
      if(match.role === 'kadep') window.location.href = 'dashboard_kadep.html';
    });
  }
  if(btnClear) btnClear.addEventListener('click', ()=>{ document.getElementById('username').value=''; document.getElementById('password').value=''; errEl.innerText=''; });
})(); // <-- close initLogin IIFE

/* ---- common auth & UI helpers used across pages ---- */
function getLoggedUser(){
  const j = localStorage.getItem('loggedUser');
  return j ? JSON.parse(j) : null;
}
function logoutAndGoLogin(){
  localStorage.removeItem('loggedUser');
  window.location.href = 'login.html';
}
function mkId(){
  return 'id_' + Date.now() + '_' + Math.floor(Math.random()*9000);
}

/* ---- student page logic (index.html) ---- */
(function initStudentPage(){
  // execute only if index.html loaded (element existence)
  const delegationForm = document.getElementById('delegationForm');
  const konversiForm = document.getElementById('konversiForm');
  const tabs = document.querySelectorAll('.tabs button');
  const panels = document.querySelectorAll('.panel');

  if(!delegationForm && !konversiForm) return; // not on student page

  // show user info and logout
  const u = getLoggedUser();
  const userInfoEl = document.getElementById('userInfo');
  if(userInfoEl) userInfoEl.innerText = u ? `${u.name} • ${u.username}` : '';
  const logoutBtn = document.getElementById('logoutBtn');
  if(logoutBtn) logoutBtn.addEventListener('click', logoutAndGoLogin);

  // tab switching
  tabs.forEach(btn=>{
    btn.addEventListener('click', ()=>{
      tabs.forEach(b=>b.classList.remove('active'));
      btn.classList.add('active');
      const target = btn.dataset.tab;
      panels.forEach(p=>{
        p.id === target ? p.classList.remove('hidden') : p.classList.add('hidden');
      });
      if(target === 'riwayat') renderHistory();
    });
  });

  // handle delegation submit
  delegationForm.addEventListener('submit', (e)=>{
    e.preventDefault();
    const fd = new FormData(delegationForm);
    const data = Object.fromEntries(fd.entries());
    data.type = 'delegation';
    data.submission_id = mkId();
    data.user_id = u.user_id;
    data.user_name = u.name;
    data.status = 'submitted';
    data.created_at = new Date().toISOString();
    const proposalInput = delegationForm.querySelector('input[name="proposal"]');
    if(proposalInput && proposalInput.files.length) data.proposal_name = proposalInput.files[0].name;
    const list = loadSubmissions();
    list.unshift(data);
    saveSubmissions(list);
    alert('Pengajuan Dana Delegasi tersimpan. Status: submitted');
    delegationForm.reset();
  });

  // handle konversi submit
  konversiForm.addEventListener('submit', (e)=>{
    e.preventDefault();
    const fd = new FormData(konversiForm);
    const data = Object.fromEntries(fd.entries());
    data.type = 'konversi';
    data.submission_id = mkId();
    data.user_id = u.user_id;
    data.user_name = u.name;
    data.status = 'submitted';
    data.created_at = new Date().toISOString();
    const buktiInput = konversiForm.querySelector('input[name="bukti"]');
    if(buktiInput && buktiInput.files.length) data.bukti_name = buktiInput.files[0].name;
    const list = loadSubmissions();
    list.unshift(data);
    saveSubmissions(list);
    alert('Klaim Konversi SKS tersimpan. Status: submitted');
    konversiForm.reset();
  });

  // history render
  function renderHistory(){
    const list = loadSubmissions().filter(s => Number(s.user_id) === Number(u.user_id));
    const cont = document.getElementById('historyList');
    cont.innerHTML = '';
    if(!list.length){ cont.innerHTML = '<p class="small">Belum ada pengajuan.</p>'; return; }
    list.forEach(item=>{
      const div = document.createElement('div'); div.className='history-item';
      div.innerHTML = `<strong>${item.type === 'delegation' ? 'Dana Delegasi' : 'Konversi SKS'}</strong>
        <div class="small">Status: ${item.status} • Waktu: ${new Date(item.created_at).toLocaleString()}</div>
        <div style="margin-top:6px">${Object.entries(item).filter(([k])=>!['type','submission_id','user_id','user_name','created_at','status'].includes(k)).map(([k,v])=>`<div><strong>${k}</strong>: ${v}</div>`).join('')}</div>
        <div style="margin-top:8px"><button data-id="${item.submission_id}" class="btn btn-ghost btn-cancel">Hapus</button></div>`;
      cont.appendChild(div);
    });
    // delete hooks (only allowed if still 'submitted')
    cont.querySelectorAll('.btn-cancel').forEach(btn=>{
      btn.addEventListener('click', ()=>{
        const id = btn.dataset.id;
        const all = loadSubmissions();
        const idx = all.findIndex(s=>s.submission_id === id && Number(s.user_id)===Number(u.user_id));
        if(idx === -1) return alert('Tidak ditemukan atau bukan milik Anda.');
        if(all[idx].status !== 'submitted') return alert('Tidak bisa menghapus. Sudah diproses.');
        if(confirm('Hapus pengajuan ini dari riwayat?')){
          all.splice(idx,1);
          saveSubmissions(all);
          renderHistory();
        }
      });
    });
  }

  // initial if riwayat active
  if(document.querySelector('.tabs button.active').dataset.tab === 'riwayat') renderHistory();
})(); // <-- close initStudentPage IIFE

/* ---- TU page logic ---- */
(function initTUPage(){
  if(!document.getElementById('tuList')) return;
  const u = getLoggedUser();
  const userInfoTU = document.getElementById('userInfoTU');
  if(userInfoTU) userInfoTU.innerText = u ? `${u.name} • ${u.username}` : '';
  const logoutBtnTU = document.getElementById('logoutBtnTU');
  if(logoutBtnTU) logoutBtnTU.addEventListener('click', logoutAndGoLogin);
  const container = document.getElementById('tuList');
  function render(){
    const all = loadSubmissions();
    container.innerHTML = '';
    if(!all.length){ container.innerHTML = '<p class="small">Belum ada pengajuan.</p>'; return; }
    all.forEach(item=>{
      const div = document.createElement('div'); div.className='history-item';
      div.innerHTML = `<strong>${item.type}</strong> • <span class="small">from ${item.user_name}</span>
        <div class="small">Status: ${item.status} • ${new Date(item.created_at).toLocaleString()}</div>
        <div style="margin-top:6px">${Object.entries(item).filter(([k])=>!['type','submission_id','user_id','user_name','created_at','status'].includes(k)).map(([k,v])=>`<div><strong>${k}</strong>: ${v}</div>`).join('')}</div>
        <div style="margin-top:8px">
          <button data-id="${item.submission_id}" class="btn-approve btn">Approve TU</button>
          <button data-id="${item.submission_id}" class="btn-reject btn btn-ghost">Reject TU</button>
        </div>`;
      container.appendChild(div);
    });
    // attach actions
    container.querySelectorAll('.btn-approve').forEach(btn=>{
      btn.addEventListener('click', ()=>{
        const id = btn.dataset.id; const list = loadSubmissions();
        const s = list.find(x=>x.submission_id === id);
        if(!s) return alert('Not found');
        if(s.status !== 'submitted') return alert('Hanya pengajuan baru yang bisa di-approve oleh TU.');
        s.status = 'approved_tu';
        s.approval_tu = { by: u.user_id, at: new Date().toISOString() };
        saveSubmissions(list);
        alert('Disetujui oleh TU. Lanjut ke Kasubag.');
        render();
      });
    });
    container.querySelectorAll('.btn-reject').forEach(btn=>{
      btn.addEventListener('click', ()=>{
        const id = btn.dataset.id; const list = loadSubmissions();
        const s = list.find(x=>x.submission_id === id);
        if(!s) return alert('Not found');
        if(s.status !== 'submitted') return alert('Hanya pengajuan baru yang bisa di-reject oleh TU.');
        s.status = 'rejected_tu';
        s.approval_tu = { by: u.user_id, at: new Date().toISOString() };
        saveSubmissions(list);
        alert('Pengajuan ditolak oleh TU.');
        render();
      });
    });
  }
  render();
  const refreshBtn = document.getElementById('refreshTU');
  if(refreshBtn) refreshBtn.addEventListener('click', render);
})(); // <-- close initTUPage IIFE

/* ---- Kasubag page logic ---- */
(function initKasubagPage(){
  if(!document.getElementById('kasubagList')) return;
  const u = getLoggedUser();
  const userInfoKas = document.getElementById('userInfoKasubag');
  if(userInfoKas) userInfoKas.innerText = u ? `${u.name} • ${u.username}` : '';
  const logoutBtnKas = document.getElementById('logoutBtnKasubag');
  if(logoutBtnKas) logoutBtnKas.addEventListener('click', logoutAndGoLogin);
  const container = document.getElementById('kasubagList');
  function render(){
    const all = loadSubmissions().filter(s => s.status === 'approved_tu');
    container.innerHTML = '';
    if(!all.length){ container.innerHTML = '<p class="small">Belum ada pengajuan untuk Kasubag.</p>'; return; }
    all.forEach(item=>{
      const div = document.createElement('div'); div.className='history-item';
      div.innerHTML = `<strong>${item.type}</strong> • <span class="small">from ${item.user_name}</span>
        <div class="small">Status: ${item.status} • ${new Date(item.created_at).toLocaleString()}</div>
        <div style="margin-top:6px">${Object.entries(item).filter(([k])=>!['type','submission_id','user_id','user_name','created_at','status'].includes(k)).map(([k,v])=>`<div><strong>${k}</strong>: ${v}</div>`).join('')}</div>
        <div style="margin-top:8px">
          <button data-id="${item.submission_id}" class="btn-approve-kas btn">Approve Kasubag</button>
          <button data-id="${item.submission_id}" class="btn-reject-kas btn btn-ghost">Reject Kasubag</button>
        </div>`;
      container.appendChild(div);
    });
    container.querySelectorAll('.btn-approve-kas').forEach(btn=>{
      btn.addEventListener('click', ()=>{
        const id = btn.dataset.id; const list = loadSubmissions(); const s = list.find(x=>x.submission_id===id);
        if(!s) return alert('Not found'); if(s.status !== 'approved_tu') return alert('Status tidak valid.');
        s.status = 'approved_kasubag';
        s.approval_kasubag = { by: u.user_id, at: new Date().toISOString() };
        saveSubmissions(list); alert('Disetujui Kasubag. Lanjut ke Kadep.'); render();
      });
    });
    container.querySelectorAll('.btn-reject-kas').forEach(btn=>{
      btn.addEventListener('click', ()=>{
        const id = btn.dataset.id; const list = loadSubmissions(); const s = list.find(x=>x.submission_id===id);
        if(!s) return alert('Not found'); if(s.status !== 'approved_tu') return alert('Status tidak valid.');
        s.status = 'rejected_kasubag';
        s.approval_kasubag = { by: u.user_id, at: new Date().toISOString() };
        saveSubmissions(list); alert('Ditolak Kasubag.'); render();
      });
    });
  }
  render();
  const refreshBtn = document.getElementById('refreshKasubag');
  if(refreshBtn) refreshBtn.addEventListener('click', render);
})(); // <-- close initKasubagPage IIFE

/* ---- Kadep page logic ---- */
(function initKadepPage(){
  if(!document.getElementById('kadepList')) return;
  const u = getLoggedUser();
  const userInfoKadep = document.getElementById('userInfoKadep');
  if(userInfoKadep) userInfoKadep.innerText = u ? `${u.name} • ${u.username}` : '';
  const logoutBtnKadep = document.getElementById('logoutBtnKadep');
  if(logoutBtnKadep) logoutBtnKadep.addEventListener('click', logoutAndGoLogin);
  const container = document.getElementById('kadepList');
  function render(){
    const all = loadSubmissions().filter(s => s.status === 'approved_kasubag');
    container.innerHTML = '';
    if(!all.length){ container.innerHTML = '<p class="small">Belum ada pengajuan untuk Kadep.</p>'; return; }
    all.forEach(item=>{
      const div = document.createElement('div'); div.className='history-item';
      div.innerHTML = `<strong>${item.type}</strong> • <span class="small">from ${item.user_name}</span>
        <div class="small">Status: ${item.status} • ${new Date(item.created_at).toLocaleString()}</div>
        <div style="margin-top:6px">${Object.entries(item).filter(([k])=>!['type','submission_id','user_id','user_name','created_at','status'].includes(k)).map(([k,v])=>`<div><strong>${k}</strong>: ${v}</div>`).join('')}</div>
        <div style="margin-top:8px">
          <button data-id="${item.submission_id}" class="btn-approve-kadep btn">Final Approve</button>
          <button data-id="${item.submission_id}" class="btn-reject-kadep btn btn-ghost">Reject</button>
        </div>`;
      container.appendChild(div);
    });
    container.querySelectorAll('.btn-approve-kadep').forEach(btn=>{
      btn.addEventListener('click', ()=>{
        const id = btn.dataset.id; const list = loadSubmissions(); const s = list.find(x=>x.submission_id===id);
        if(!s) return alert('Not found'); if(s.status!=='approved_kasubag') return alert('Status tidak valid.');
        s.status = 'approved_kadep';
        s.approval_kadep = { by: u.user_id, at: new Date().toISOString() };
        s.finalized_at = new Date().toISOString();
        saveSubmissions(list); alert('Disetujui Kadep. Proses selesai (status: approved_kadep).'); render();
      });
    });
    container.querySelectorAll('.btn-reject-kadep').forEach(btn=>{
      btn.addEventListener('click', ()=>{
        const id = btn.dataset.id; const list = loadSubmissions(); const s = list.find(x=>x.submission_id===id);
        if(!s) return alert('Not found'); if(s.status!=='approved_kasubag') return alert('Status tidak valid.');
        s.status = 'rejected_kadep';
        s.approval_kadep = { by: u.user_id, at: new Date().toISOString() };
        saveSubmissions(list); alert('Ditolak Kadep.'); render();
      });
    });
  }
  render();
  const refreshBtn = document.getElementById('refreshKadep');
  if(refreshBtn) refreshBtn.addEventListener('click', render);
})(); // <-- close initKadepPage IIFE

/* ---- small convenience: attach logout for multiple pages if buttons exist ---- */
document.querySelectorAll('#logoutBtn, #logoutBtnTU, #logoutBtnKasubag, #logoutBtnKadep').forEach(btn=>{
  if(btn) btn.addEventListener('click', logoutAndGoLogin);
});

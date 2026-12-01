// ===== วาง Web App URL จาก Google Apps Script ตรงนี้ =====
const GAS_API_URL = 'https://script.google.com/macros/s/AKfycbzVQ1XggRwX-18W2cZ9gm-ro99zYKedP-3aUECD7HX5L4pUMHOV_u_GIRhcfQBRw8gp/exec';

// =========================================================
// ส่วนที่ 1: ระบบ Background Canvas (อนุภาค + เส้นเชื่อมเมาส์ + ดาวตก)
// =========================================================
(function initEpicBackground() {
  const canvas = document.getElementById('bg-canvas');
  const ctx = canvas.getContext('2d');
  const mouseGlow = document.getElementById('mouse-glow');

  let width = (canvas.width = window.innerWidth);
  let height = (canvas.height = window.innerHeight);

  const mouse = { x: null, y: null, radius: 170 };
  const colors = ['#38bdf8', '#818cf8', '#c084fc', '#2dd4bf'];

  window.addEventListener('resize', () => {
    width = canvas.width = window.innerWidth;
    height = canvas.height = window.innerHeight;
    createParticles();
  });

  window.addEventListener('mousemove', (e) => {
    mouse.x = e.clientX;
    mouse.y = e.clientY;
    mouseGlow.style.left = `${e.clientX}px`;
    mouseGlow.style.top = `${e.clientY}px`;
    mouseGlow.style.opacity = '1';
  });

  window.addEventListener('mouseleave', () => {
    mouse.x = null;
    mouse.y = null;
    mouseGlow.style.opacity = '0';
  });

  let particles = [];
  function createParticles() {
    particles = [];
    const count = Math.min(95, Math.floor((width * height) / 14000));
    for (let i = 0; i < count; i++) {
      particles.push({
        x: Math.random() * width,
        y: Math.random() * height,
        vx: (Math.random() - 0.5) * 0.7,
        vy: (Math.random() - 0.5) * 0.7,
        size: Math.random() * 2.2 + 0.8,
        color: colors[Math.floor(Math.random() * colors.length)]
      });
    }
  }

  let shootingStars = [];
  function spawnShootingStar() {
    shootingStars.push({
      x: Math.random() * width * 0.8 + width * 0.1,
      y: Math.random() * height * 0.35,
      len: Math.random() * 110 + 70,
      speed: Math.random() * 9 + 10,
      angle: Math.PI / 4 + (Math.random() * 0.2 - 0.1),
      opacity: 1
    });
  }
  setInterval(() => {
    if (Math.random() < 0.75) spawnShootingStar();
  }, 2200);

  function animate() {
    ctx.clearRect(0, 0, width, height);

    for (let i = 0; i < particles.length; i++) {
      const p = particles[i];
      p.x += p.vx;
      p.y += p.vy;

      if (p.x < 0 || p.x > width) p.vx *= -1;
      if (p.y < 0 || p.y > height) p.vy *= -1;

      ctx.beginPath();
      ctx.arc(p.x, p.y, p.size, 0, Math.PI * 2);
      ctx.fillStyle = p.color;
      ctx.shadowBlur = 10;
      ctx.shadowColor = p.color;
      ctx.fill();
      ctx.shadowBlur = 0;

      for (let j = i + 1; j < particles.length; j++) {
        const p2 = particles[j];
        const dist = Math.hypot(p.x - p2.x, p.y - p2.y);
        if (dist < 125) {
          ctx.beginPath();
          ctx.strokeStyle = `rgba(56, 189, 248, ${(1 - dist / 125) * 0.25})`;
          ctx.lineWidth = 0.8;
          ctx.moveTo(p.x, p.y);
          ctx.lineTo(p2.x, p2.y);
          ctx.stroke();
        }
      }

      if (mouse.x !== null) {
        const distMouse = Math.hypot(p.x - mouse.x, p.y - mouse.y);
        if (distMouse < mouse.radius) {
          ctx.beginPath();
          ctx.strokeStyle = `rgba(168, 85, 247, ${(1 - distMouse / mouse.radius) * 0.6})`;
          ctx.lineWidth = 1.2;
          ctx.moveTo(p.x, p.y);
          ctx.lineTo(mouse.x, mouse.y);
          ctx.stroke();
        }
      }
    }

    for (let i = shootingStars.length - 1; i >= 0; i--) {
      const s = shootingStars[i];
      const endX = s.x - Math.cos(s.angle) * s.len;
      const endY = s.y - Math.sin(s.angle) * s.len;

      const grad = ctx.createLinearGradient(s.x, s.y, endX, endY);
      grad.addColorStop(0, `rgba(255, 255, 255, ${s.opacity})`);
      grad.addColorStop(0.4, `rgba(56, 189, 248, ${s.opacity * 0.7})`);
      grad.addColorStop(1, 'rgba(56, 189, 248, 0)');

      ctx.beginPath();
      ctx.strokeStyle = grad;
      ctx.lineWidth = 2.2;
      ctx.moveTo(s.x, s.y);
      ctx.lineTo(endX, endY);
      ctx.stroke();

      s.x += Math.cos(s.angle) * s.speed;
      s.y += Math.sin(s.angle) * s.speed;
      s.opacity -= 0.015;

      if (s.opacity <= 0 || s.x > width + 150 || s.y > height + 150) {
        shootingStars.splice(i, 1);
      }
    }

    requestAnimationFrame(animate);
  }

  createParticles();
  animate();
})();

// =========================================================
// ส่วนที่ 2: เชื่อมต่อฐานข้อมูล Google Sheets ผ่าน Apps Script
// =========================================================
let tickets = [];

const ticketForm = document.getElementById('ticket-form');
const ticketListEl = document.getElementById('ticket-list');
const searchInput = document.getElementById('search-input');
const filterStatus = document.getElementById('filter-status');

function escapeHTML(str) {
  const div = document.createElement('div');
  div.textContent = str;
  return div.innerHTML;
}

function getCategoryIcon(category) {
  switch (category) {
    case 'ไอที/คอมพิวเตอร์': return 'cpu';
    case 'ไฟฟ้า/แสงสว่าง': return 'zap';
    case 'แอร์/ประปา': return 'droplets';
    case 'เฟอร์นิเจอร์/อาคาร': return 'armchair';
    default: return 'wrench';
  }
}

function getStatusIcon(status) {
  switch (status) {
    case 'รอดำเนินการ': return 'clock';
    case 'กำลังซ่อม': return 'settings';
    case 'เสร็จสิ้น': return 'check-circle-2';
    default: return 'circle';
  }
}

function showToast(message, type = 'success') {
  const container = document.getElementById('toast-container');
  const toast = document.createElement('div');
  toast.className = `toast ${type}`;

  const iconName = type === 'danger' ? 'trash-2' : (type === 'info' ? 'info' : 'check-circle-2');
  toast.innerHTML = `<i data-lucide="${iconName}" style="width:18px;height:18px;"></i><span>${escapeHTML(message)}</span>`;
  container.appendChild(toast);

  if (window.lucide) lucide.createIcons();

  setTimeout(() => {
    toast.style.opacity = '0';
    toast.style.transform = 'translateX(20px)';
    toast.style.transition = 'all 0.3s ease';
    setTimeout(() => toast.remove(), 300);
  }, 3200);
}

// โหลดรายการจาก Google Sheets
async function loadTickets() {
  if (!GAS_API_URL || GAS_API_URL.includes('วาง_WEB_APP_URL')) {
    ticketListEl.innerHTML = `
      <div class="empty-state">
        <i data-lucide="alert-triangle"></i>
        <span>กรุณานำ Web App URL จาก Google Apps Script มาใส่ในไฟล์ script.js ก่อนนะครับ</span>
      </div>`;
    if (window.lucide) lucide.createIcons();
    return;
  }

  ticketListEl.innerHTML = `
    <div class="empty-state">
      <i data-lucide="loader-2" class="spin-slow"></i>
      <span>กำลังโหลดข้อมูลจาก Google Sheets...</span>
    </div>`;
  if (window.lucide) lucide.createIcons();

  try {
    const res = await fetch(`${GAS_API_URL}?t=${Date.now()}`);
    const result = await res.json();
    if (result.status === 'success') {
      tickets = result.data;
      renderTickets();
    } else {
      showToast('โหลดข้อมูลไม่สำเร็จ: ' + result.message, 'danger');
    }
  } catch (err) {
    console.error(err);
    showToast('ไม่สามารถเชื่อมต่อ Google Sheets ได้', 'danger');
  }
}

// ส่งคำสั่งแบบ POST ไปยัง Apps Script
async function postToGAS(payload) {
  const res = await fetch(GAS_API_URL, {
    method: 'POST',
    headers: { 'Content-Type': 'text/plain;charset=utf-8' },
    body: JSON.stringify(payload)
  });
  return await res.json();
}

// บันทึก Ticket ใหม่ลง Google Sheets + ส่ง LINE
ticketForm.addEventListener('submit', async (e) => {
  e.preventDefault();

  const submitBtn = document.getElementById('submit-btn');
  submitBtn.disabled = true;
  submitBtn.innerHTML = `<i data-lucide="loader-2" class="icon-sm spin-slow"></i><span>กำลังบันทึก & ส่งแจ้งเตือน...</span>`;
  if (window.lucide) lucide.createIcons();

  const payload = {
    action: 'create',
    requester: document.getElementById('requester').value.trim(),
    department: document.getElementById('department').value.trim(),
    category: document.getElementById('category').value,
    priority: document.getElementById('priority').value,
    title: document.getElementById('title').value.trim(),
    description: document.getElementById('description').value.trim() || '-'
  };

  try {
    const result = await postToGAS(payload);
    if (result.status === 'success') {
      ticketForm.reset();
      await loadTickets();
      if (result.line_sent) {
        showToast(`บันทึก #${result.id} ลง Google Sheets และส่งเข้า LINE แล้ว!`);
      } else {
        showToast(`บันทึก #${result.id} ลง Google Sheets เรียบร้อยแล้ว`);
      }
    } else {
      showToast('บันทึกไม่สำเร็จ: ' + result.message, 'danger');
    }
  } catch (err) {
    console.error(err);
    showToast('เชื่อมต่อ Google Sheets ล้มเหลว', 'danger');
  } finally {
    submitBtn.disabled = false;
    submitBtn.innerHTML = `<i data-lucide="send" class="icon-sm"></i><span>ส่งแจ้งซ่อม & แจ้งเตือน LINE</span>`;
    if (window.lucide) lucide.createIcons();
  }
});

// อัปเดตสถานะลง Google Sheets
window.updateStatus = async function (id, newStatus) {
  showToast(`กำลังอัปเดตสถานะ #${id}...`, 'info');
  try {
    const result = await postToGAS({ action: 'update_status', id, status: newStatus });
    if (result.status === 'success') {
      await loadTickets();
      showToast(`อัปเดต #${id} เป็น "${newStatus}" แล้ว`);
    }
  } catch (err) {
    showToast('อัปเดตสถานะไม่สำเร็จ', 'danger');
  }
};

// ลบรายการออกจาก Google Sheets
window.deleteTicket = async function (id) {
  if (!confirm(`ต้องการลบรายการ ${id} ออกจาก Google Sheets ใช่หรือไม่?`)) return;

  showToast(`กำลังลบรายการ #${id}...`, 'info');
  try {
    const result = await postToGAS({ action: 'delete', id });
    if (result.status === 'success') {
      await loadTickets();
      showToast(`ลบรายการ #${id} แล้ว`, 'danger');
    }
  } catch (err) {
    showToast('ลบรายการไม่สำเร็จ', 'danger');
  }
};

function updateStats() {
  document.getElementById('stat-total').textContent = tickets.length;
  document.getElementById('stat-pending').textContent = tickets.filter(t => t.status === 'รอดำเนินการ').length;
  document.getElementById('stat-progress').textContent = tickets.filter(t => t.status === 'กำลังซ่อม').length;
  document.getElementById('stat-done').textContent = tickets.filter(t => t.status === 'เสร็จสิ้น').length;
}

function renderTickets() {
  updateStats();

  const keyword = searchInput.value.toLowerCase();
  const statusFilter = filterStatus.value;

  const filtered = tickets.filter(t => {
    const matchKeyword =
      t.id.toLowerCase().includes(keyword) ||
      t.title.toLowerCase().includes(keyword) ||
      t.requester.toLowerCase().includes(keyword) ||
      t.department.toLowerCase().includes(keyword);

    const matchStatus = statusFilter === 'ทั้งหมด' || t.status === statusFilter;
    return matchKeyword && matchStatus;
  });

  if (filtered.length === 0) {
    ticketListEl.innerHTML = `
      <div class="empty-state">
        <i data-lucide="inbox"></i>
        <span>ยังไม่มีรายการแจ้งซ่อม</span>
      </div>`;
    if (window.lucide) lucide.createIcons();
    return;
  }

  ticketListEl.innerHTML = filtered.map(t => {
    const catIcon = getCategoryIcon(t.category);
    const statusIcon = getStatusIcon(t.status);
    const priorityIcon = t.priority === 'ด่วนมาก' ? 'flame' : 'alert-circle';

    return `
      <div class="ticket-item">
        <div class="ticket-top">
          <div class="ticket-id-wrap">
            <span class="cat-icon-badge"><i data-lucide="${catIcon}"></i></span>
            <span class="ticket-id">#${escapeHTML(t.id)}</span>
            <span class="ticket-cat">• ${escapeHTML(t.category)}</span>
          </div>
          <div class="badges">
            <span class="badge badge-priority-${t.priority}">
              <i data-lucide="${priorityIcon}"></i> ${escapeHTML(t.priority)}
            </span>
            <span class="badge badge-status-${t.status}">
              <i data-lucide="${statusIcon}" class="${t.status === 'กำลังซ่อม' ? 'spin-slow' : ''}"></i> ${escapeHTML(t.status)}
            </span>
          </div>
        </div>

        <div class="ticket-title">${escapeHTML(t.title)}</div>
        <div class="ticket-desc">${escapeHTML(t.description)}</div>
        
        <div class="ticket-meta">
          <span class="meta-item"><i data-lucide="user"></i> ${escapeHTML(t.requester)}</span>
          <span class="meta-item"><i data-lucide="building-2"></i> ${escapeHTML(t.department)}</span>
          <span class="meta-item"><i data-lucide="calendar"></i> ${escapeHTML(t.createdAt)}</span>
        </div>

        <div class="ticket-actions">
          <select class="status-select" onchange="updateStatus('${t.id}', this.value)">
            <option value="รอดำเนินการ" ${t.status === 'รอดำเนินการ' ? 'selected' : ''}>รอดำเนินการ</option>
            <option value="กำลังซ่อม" ${t.status === 'กำลังซ่อม' ? 'selected' : ''}>กำลังซ่อม</option>
            <option value="เสร็จสิ้น" ${t.status === 'เสร็จสิ้น' ? 'selected' : ''}>เสร็จสิ้น</option>
          </select>
          <button class="btn-delete" onclick="deleteTicket('${t.id}')">
            <i data-lucide="trash-2"></i> ลบรายการ
          </button>
        </div>
      </div>
    `;
  }).join('');

  if (window.lucide) lucide.createIcons();
}

searchInput.addEventListener('input', renderTickets);
filterStatus.addEventListener('change', renderTickets);

loadTickets();
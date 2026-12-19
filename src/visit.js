(function () {
  const root = document.getElementById('sv-visit-app');
  if (!root) return;

  const locale = root.dataset.locale || 'th';
  const apiBase = root.dataset.apiBase || 'https://sv-portal.somkidvittaya.ac.th';

  const COPY = {
    th: {
      months: ['มกราคม','กุมภาพันธ์','มีนาคม','เมษายน','พฤษภาคม','มิถุนายน','กรกฎาคม','สิงหาคม','กันยายน','ตุลาคม','พฤศจิกายน','ธันวาคม'],
      weekdays: ['อา','จ','อ','พ','พฤ','ศ','ส'],
      loadingCal: 'กำลังตรวจสอบวันว่าง...',
      loadErr: 'ไม่สามารถเชื่อมต่อระบบตารางนัดได้ กรุณาลองใหม่หรือโทร (+66)38-611251',
      pickDateFirst: 'เลือกวันที่จากปฏิทินด้านซ้ายเพื่อดูรอบเวลาที่ว่าง',
      noSlots: 'ไม่มีรอบเวลาว่างในวันที่เลือก',
      seatsLeft: (n) => `ว่าง ${n} ครอบครัว`,
      full: 'เต็มแล้ว',
      submitting: 'กำลังบันทึกการจอง...',
      submitBtn: 'ยืนยันการนัดเยี่ยมชม',
      selectDateSlotErr: 'กรุณาเลือกวันและรอบเวลาที่ต้องการเยี่ยมชม',
      confirmedTitle: 'ได้รับคำขอนัดเยี่ยมชมเรียบร้อยแล้ว',
      confirmedSub: 'เจ้าหน้าที่ฝ่ายรับสมัครจะตรวจสอบและยืนยันนัดหมายให้ท่านโดยเร็วที่สุด',
      codeLabel: 'รหัสการจอง',
      dateLabel: 'วันที่เยี่ยมชม',
      slotLabel: 'รอบเวลา',
      downloadIcs: 'เพิ่มลงปฏิทิน (.ics)',
      googleCal: 'เพิ่มลง Google Calendar',
      bookAnother: 'จองนัดหมายเพิ่มเติม',
      yearOffset: 543,
    },
    en: {
      months: ['January','February','March','April','May','June','July','August','September','October','November','December'],
      weekdays: ['Sun','Mon','Tue','Wed','Thu','Fri','Sat'],
      loadingCal: 'Checking availability...',
      loadErr: 'Unable to load availability. Please try again or call (+66)38-611251.',
      pickDateFirst: 'Select an available date on the calendar to view sessions.',
      noSlots: 'No sessions available on this date.',
      seatsLeft: (n) => `${n} ${n === 1 ? 'family' : 'families'} left`,
      full: 'Full',
      submitting: 'Submitting booking...',
      submitBtn: 'Confirm School Visit',
      selectDateSlotErr: 'Please select a date and time session.',
      confirmedTitle: 'School Visit Request Received',
      confirmedSub: 'Our Admissions team will review and confirm your appointment shortly.',
      codeLabel: 'Booking Code',
      dateLabel: 'Visit Date',
      slotLabel: 'Session',
      downloadIcs: 'Add to Calendar (.ics)',
      googleCal: 'Add to Google Calendar',
      bookAnother: 'Book another visit',
      yearOffset: 0,
    },
    zh: {
      months: ['1月','2月','3月','4月','5月','6月','7月','8月','9月','10月','11月','12月'],
      weekdays: ['日','一','二','三','四','五','六'],
      loadingCal: '正在查询可预约日期...',
      loadErr: '无法加载预约日历，请重试或致电 (+66)38-611251。',
      pickDateFirst: '请先在左侧日历选择可预约日期以查看时段。',
      noSlots: '所选日期暂无可用时段。',
      seatsLeft: (n) => `剩余 ${n} 个家庭名额`,
      full: '已满',
      submitting: '正在提交预约...',
      submitBtn: '确认预约参观',
      selectDateSlotErr: '请选择参观日期和时段。',
      confirmedTitle: '已收到您的校园参观预约',
      confirmedSub: '我们的招生团队将尽快审核并与您确认预约详情。',
      codeLabel: '预约编号',
      dateLabel: '参观日期',
      slotLabel: '参观时段',
      downloadIcs: '添加到日历 (.ics)',
      googleCal: '添加到 Google 日历',
      bookAnother: '预约其他时间',
      yearOffset: 0,
    },
  }[locale] || {};

  const now = new Date();
  let curYear = now.getFullYear();
  let curMonth = now.getMonth() + 1; // 1-12
  let monthData = null;
  let selectedDate = null;
  let selectedSlot = null;

  const calTitle = document.getElementById('svCalTitle');
  const calGrid = document.getElementById('svCalGrid');
  const calStatus = document.getElementById('svCalStatus');
  const slotList = document.getElementById('svSlotList');
  const btnPrev = document.getElementById('svCalPrev');
  const btnNext = document.getElementById('svCalNext');
  const bookingForm = document.getElementById('svVisitForm');
  const formError = document.getElementById('svVisitError');
  const btnSubmit = document.getElementById('svVisitSubmit');
  const selectedSummary = document.getElementById('svSelectedSummary');
  const bookingPanel = document.getElementById('svVisitBookingPanel');
  const successPanel = document.getElementById('svVisitSuccessPanel');

  function monthKey(y, m) {
    return `${y}-${String(m).padStart(2, '0')}`;
  }

  function formatDisplayDate(dateStr) {
    const [y, m, d] = dateStr.split('-').map(Number);
    const mName = COPY.months[m - 1] || '';
    if (locale === 'zh') return `${y}年${m}月${d}日`;
    return `${d} ${mName} ${y + COPY.yearOffset}`;
  }

  function updateSummary() {
    if (!selectedSummary) return;
    if (selectedDate && selectedSlot) {
      const slotLabel =
        locale === 'en'
          ? selectedSlot.label_en
          : locale === 'zh'
          ? selectedSlot.label_zh
          : selectedSlot.label_th;
      selectedSummary.textContent = `${formatDisplayDate(selectedDate)} · ${slotLabel}`;
      selectedSummary.classList.add('has-selection');
    } else if (selectedDate) {
      selectedSummary.textContent = formatDisplayDate(selectedDate);
      selectedSummary.classList.remove('has-selection');
    } else {
      selectedSummary.textContent = COPY.pickDateFirst;
      selectedSummary.classList.remove('has-selection');
    }
  }

  function renderSlots() {
    if (!slotList) return;
    if (!selectedDate || !monthData || !monthData.days || !monthData.days[selectedDate]) {
      slotList.innerHTML = `<p class="sv-muted">${COPY.pickDateFirst}</p>`;
      updateSummary();
      return;
    }
    const dayInfo = monthData.days[selectedDate];
    if (!dayInfo.slots || dayInfo.slots.length === 0) {
      slotList.innerHTML = `<p class="sv-muted">${COPY.noSlots}</p>`;
      updateSummary();
      return;
    }

    slotList.innerHTML = '';
    dayInfo.slots.forEach((slot) => {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'sv-slot-btn' + (selectedSlot && selectedSlot.id === slot.id ? ' active' : '');
      btn.disabled = slot.remaining <= 0;
      const label =
        locale === 'en' ? slot.label_en : locale === 'zh' ? slot.label_zh : slot.label_th;
      const badge = slot.remaining > 0 ? COPY.seatsLeft(slot.remaining) : COPY.full;
      btn.innerHTML = `<span class="sv-slot-label">${label}</span><span class="sv-slot-meta">${badge}</span>`;
      btn.addEventListener('click', () => {
        selectedSlot = slot;
        renderSlots();
      });
      slotList.appendChild(btn);
    });
    updateSummary();
  }

  function renderCalendar() {
    if (!calGrid || !calTitle) return;
    calTitle.textContent =
      locale === 'zh'
        ? `${curYear}年 ${COPY.months[curMonth - 1]}`
        : `${COPY.months[curMonth - 1]} ${curYear + COPY.yearOffset}`;

    calGrid.innerHTML = '';
    COPY.weekdays.forEach((w) => {
      const h = document.createElement('div');
      h.className = 'sv-cal-dow';
      h.textContent = w;
      calGrid.appendChild(h);
    });

    const firstDow = new Date(Date.UTC(curYear, curMonth - 1, 1)).getUTCDay();
    const totalDays = new Date(Date.UTC(curYear, curMonth, 0)).getUTCDate();

    for (let i = 0; i < firstDow; i++) {
      const blank = document.createElement('div');
      blank.className = 'sv-cal-blank';
      calGrid.appendChild(blank);
    }

    for (let d = 1; d <= totalDays; d++) {
      const dateStr = `${monthKey(curYear, curMonth)}-${String(d).padStart(2, '0')}`;
      const info = monthData && monthData.days ? monthData.days[dateStr] : null;
      const isOpen = Boolean(info && info.open);
      const cell = document.createElement('button');
      cell.type = 'button';
      cell.textContent = String(d);
      cell.className =
        'sv-cal-day' +
        (isOpen ? ' open' : ' closed') +
        (selectedDate === dateStr ? ' selected' : '');
      cell.disabled = !isOpen;
      if (isOpen) {
        cell.addEventListener('click', () => {
          selectedDate = dateStr;
          const firstAvail = (info.slots || []).find((s) => s.remaining > 0) || null;
          selectedSlot = firstAvail;
          renderCalendar();
          renderSlots();
        });
      }
      calGrid.appendChild(cell);
    }
  }

  async function loadMonth() {
    if (calStatus) calStatus.textContent = COPY.loadingCal;
    try {
      const res = await fetch(`${apiBase}/api/school-visit/availability?month=${monthKey(curYear, curMonth)}`);
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Error');
      monthData = data;
      if (calStatus) calStatus.textContent = '';

      // Auto-select first open day if none selected in this month
      if (!selectedDate || !monthData.days[selectedDate] || !monthData.days[selectedDate].open) {
        const firstOpen = Object.keys(monthData.days || {}).find((k) => monthData.days[k].open);
        if (firstOpen) {
          selectedDate = firstOpen;
          selectedSlot = (monthData.days[firstOpen].slots || []).find((s) => s.remaining > 0) || null;
        } else {
          selectedDate = null;
          selectedSlot = null;
        }
      }
      renderCalendar();
      renderSlots();
    } catch (err) {
      if (calStatus) calStatus.textContent = COPY.loadErr;
      renderCalendar();
    }
  }

  if (btnPrev) {
    btnPrev.addEventListener('click', () => {
      curMonth -= 1;
      if (curMonth < 1) {
        curMonth = 12;
        curYear -= 1;
      }
      selectedDate = null;
      selectedSlot = null;
      loadMonth();
    });
  }
  if (btnNext) {
    btnNext.addEventListener('click', () => {
      curMonth += 1;
      if (curMonth > 12) {
        curMonth = 1;
        curYear += 1;
      }
      selectedDate = null;
      selectedSlot = null;
      loadMonth();
    });
  }

  function downloadIcsFile(content, filename) {
    const blob = new Blob([content], { type: 'text/calendar;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = filename;
    document.body.appendChild(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 4000);
  }

  if (bookingForm) {
    bookingForm.addEventListener('submit', async (e) => {
      e.preventDefault();
      if (formError) formError.textContent = '';

      if (!selectedDate || !selectedSlot) {
        if (formError) formError.textContent = COPY.selectDateSlotErr;
        return;
      }

      const fd = new FormData(bookingForm);
      const payload = {
        visit_date: selectedDate,
        slot_id: selectedSlot.id,
        parent_name: String(fd.get('parent_name') || '').trim(),
        phone: String(fd.get('phone') || '').trim(),
        email: String(fd.get('email') || '').trim(),
        line_id: String(fd.get('line_id') || '').trim(),
        student_name: String(fd.get('student_name') || '').trim(),
        student_age_or_grade: String(fd.get('student_age_or_grade') || '').trim(),
        interested_level: String(fd.get('interested_level') || 'kindergarten'),
        guests_count: Number(fd.get('guests_count') || 2),
        notes: String(fd.get('notes') || '').trim(),
        locale,
      };

      if (btnSubmit) {
        btnSubmit.disabled = true;
        btnSubmit.textContent = COPY.submitting;
      }

      try {
        const res = await fetch(`${apiBase}/api/school-visit/book`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(payload),
        });
        const data = await res.json();
        if (!res.ok) throw new Error(data.error || COPY.loadErr);

        // Show confirmation panel
        if (bookingPanel) bookingPanel.style.display = 'none';
        if (successPanel) {
          successPanel.style.display = 'block';
          successPanel.innerHTML = `
            <div class="sv-confirm-card">
              <div class="sv-confirm-code">${COPY.codeLabel}: <strong>${data.booking.booking_code}</strong></div>
              <h2>${COPY.confirmedTitle}</h2>
              <p class="sv-confirm-sub">${COPY.confirmedSub}</p>
              <div class="sv-confirm-meta">
                <div><span>${COPY.dateLabel}</span><strong>${formatDisplayDate(data.booking.visit_date)}</strong></div>
                <div><span>${COPY.slotLabel}</span><strong>${data.booking.slot_label}</strong></div>
              </div>
              <div class="sv-confirm-actions">
                <button type="button" id="svBtnIcs" class="button primary">${COPY.downloadIcs}</button>
                <a href="${data.googleCalendarUrl}" target="_blank" rel="noopener noreferrer" class="button secondary">${COPY.googleCal}</a>
              </div>
              <button type="button" id="svBtnAgain" class="sv-link-reset">${COPY.bookAnother}</button>
            </div>
          `;
          const btnIcs = document.getElementById('svBtnIcs');
          if (btnIcs) {
            btnIcs.addEventListener('click', () =>
              downloadIcsFile(data.icsContent, `${data.booking.booking_code}.ics`)
            );
          }
          const btnAgain = document.getElementById('svBtnAgain');
          if (btnAgain) {
            btnAgain.addEventListener('click', () => {
              bookingForm.reset();
              successPanel.style.display = 'none';
              if (bookingPanel) bookingPanel.style.display = '';
              loadMonth();
            });
          }
        }
        window.scrollTo({ top: 0, behavior: 'smooth' });
      } catch (err) {
        if (formError) formError.textContent = err.message || COPY.loadErr;
      } finally {
        if (btnSubmit) {
          btnSubmit.disabled = false;
          btnSubmit.textContent = COPY.submitBtn;
        }
      }
    });
  }

  loadMonth();
})();

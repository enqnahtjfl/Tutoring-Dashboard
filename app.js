/* 기말고사 진도판 – 학생 화면 동작
 * 모든 내용은 선생님 구글 시트에서 와요. 이 파일은 고칠 필요가 없어요.
 * 학생에게는 진도·숙제 현황과 '선생님 확인 + 한마디'만 와요. (분석 내용은 시트에만 있음)
 * 쿠키·광고·추적 없음. 기기에 아무것도 저장하지 않아요.
 */
(function () {
  'use strict';

  var SCRIPT_URL = ((window.APP_CONFIG && window.APP_CONFIG.SCRIPT_URL) || '').trim();
  var DEMO = !SCRIPT_URL;
  var STEP_NAMES = ['수업', '활동지', '문제', '오답 확인'];
  var ICON = { done: '✓', doing: '…', todo: '–' };
  var WORD = { done: '완료', doing: '진행 중', todo: '아직' };
  var DAYS = ['일', '월', '화', '수', '목', '금', '토'];

  var $ = function (s) { return document.querySelector(s); };
  var data = null;

  function el(tag, cls, text) {
    var e = document.createElement(tag);
    if (cls) e.className = cls;
    if (text != null) e.textContent = text; // 시트 내용이 HTML로 실행되지 않게 글자로만 넣음
    return e;
  }

  /* ───── 날짜 ───── */
  function parseDay(s) {
    var m = String(s || '').match(/^(\d{4})-(\d{2})-(\d{2})$/);
    return m ? new Date(+m[1], +m[2] - 1, +m[3]) : null;
  }
  function today() { var d = new Date(); return new Date(d.getFullYear(), d.getMonth(), d.getDate()); }
  function daysUntil(d) { return Math.round((d - today()) / 86400000); }
  function short(d) { return (d.getMonth() + 1) + '/' + d.getDate() + '(' + DAYS[d.getDay()] + ')'; }
  function fmt(d) { return d.getFullYear() + '-' + ('0' + (d.getMonth() + 1)).slice(-2) + '-' + ('0' + d.getDate()).slice(-2); }

  /* ───── 불러오기 ───── */
  function load() {
    fetch(DEMO ? 'sample-data.json' : SCRIPT_URL, { cache: 'no-store' })
      .then(function (r) { return r.json(); })
      .then(function (d) {
        if (!d.ok) throw new Error(d.error || '불러오기 실패');
        data = d;
        render();
        $('#status').hidden = true;
        $('#content').hidden = false;
      })
      .catch(function (err) {
        var st = $('#status');
        st.textContent = '내용을 불러오지 못했어요. 인터넷을 확인하고 새로고침해 주세요. (' + err.message + ')';
        st.className = 'msg';
      });
  }

  function render() {
    $('#title').textContent = data.student ? data.student + '의 기말고사 진도판' : '기말고사 진도판';
    var lc = parseDay(data.lastConfirm);
    $('#watch').hidden = !lc;
    if (lc) $('#watch').textContent = '선생님이 ' + (daysUntil(lc) === 0 ? '오늘' : short(lc) + '에') + ' 숙제를 확인했어요';
    renderSummary();
    renderUnits();
    renderHw($('#current'), data.current, true);
    renderHw($('#past'), data.past, false);
    $('#past-box').hidden = !data.past.length;
    var n = new Date();
    $('#loaded').textContent = 'Updated ' + n.getHours() + ':' + ('0' + n.getMinutes()).slice(-2) +
      ' · 새로고침하면 최신 내용이 보여요';
  }

  /* ───── 1) 요약 카드 ───── */
  function renderSummary() {
    var exam = parseDay(data.examDate);
    if (exam) {
      var n = daysUntil(exam);
      $('#dday').textContent = n > 0 ? 'D-' + n : n === 0 ? 'D-Day' : 'Done';
      $('#exam-date').textContent = short(exam) + (data.lessonsLeft != null && n > 0 ? ' · 수업 ' + data.lessonsLeft + '번 남음' : '');
    } else {
      $('#dday').textContent = '–';
      $('#exam-date').textContent = '날짜 미정';
    }
    var total = data.units.length * 4, done = 0;
    data.units.forEach(function (u) { u.steps.forEach(function (s) { if (s === 'done') done++; }); });
    var pct = total ? Math.round(done / total * 100) : 0;
    $('#progress').textContent = pct + '%';
    $('#progress-bar').style.width = pct + '%';
    updateCount();
  }

  function updateCount() {
    var total = data.current.length;
    var done = data.current.filter(function (h) { return h.checked || h.confirmed; }).length;
    $('#week-count').textContent = done + '/' + total;
    $('#week-bar').style.width = (total ? done / total * 100 : 0) + '%';
  }

  /* ───── 2) 진도 ───── */
  function renderUnits() {
    var box = $('#units');
    box.textContent = '';
    if (!data.units.length) { box.appendChild(el('p', 'muted', '아직 범위가 없어요.')); return; }
    data.units.forEach(function (u) {
      var card = el('div', 'unit');
      var top = el('div', 'unit-top');
      top.appendChild(el('span', 'unit-name', u.name));
      var d = u.steps.filter(function (s) { return s === 'done'; }).length;
      top.appendChild(el('span', 'unit-pct', d + '/4'));
      card.appendChild(top);
      var segs = el('div', 'steps'), names = el('div', 'step-names');
      segs.setAttribute('aria-hidden', 'true');
      u.steps.forEach(function (s, i) {
        segs.appendChild(el('span', 'seg ' + s));
        var n = el('span', s, STEP_NAMES[i]);
        n.setAttribute('aria-label', STEP_NAMES[i] + ' ' + WORD[s]);
        names.appendChild(n);
      });
      card.appendChild(segs);
      card.appendChild(names);
      if (u.memo) card.appendChild(el('p', 'memo', u.memo));
      box.appendChild(card);
    });
  }

  /* ───── 3) 숙제 ───── */
  function renderHw(box, list, editable) {
    box.textContent = '';
    if (!list.length) { box.appendChild(el('li', 'muted', '아직 숙제가 없어요.')); return; }
    list.forEach(function (h) {
      var li = el('li');
      var row = el('div', 'row');
      var label = el('label', 'check');
      var cb = el('input');
      cb.type = 'checkbox';
      cb.setAttribute('aria-label', h.title + ' 다 했어요');
      label.appendChild(cb);
      label.appendChild(el('span'));
      row.appendChild(label);
      var body = el('div', 'body');
      body.appendChild(el('span', 'item-name', h.title));
      var meta = el('div', 'meta');
      var pill = el('span', 'tag');
      meta.appendChild(pill);
      if (h.unit) meta.appendChild(el('span', null, h.unit));
      if (h.pdf && editable) {
        var a = el('a', 'pdf', 'PDF 열기 ↗');
        a.href = h.pdf;
        a.target = '_blank';
        a.rel = 'noopener noreferrer';
        meta.appendChild(a);
      }
      body.appendChild(meta);

      // 사진 올리기 (이번 숙제에서만, 선생님 확인 전까지)
      var up = el('div', 'upload');
      var file = el('input');
      file.type = 'file';
      file.accept = 'image/*';
      file.multiple = true;
      file.hidden = true;
      var upBtn = el('button', 'up-btn', '사진 올리기');
      upBtn.type = 'button';
      var upInfo = el('span', 'up-info');
      upBtn.onclick = function () { file.click(); };
      up.appendChild(file);
      up.appendChild(upBtn);
      up.appendChild(upInfo);
      if (editable) body.appendChild(up);

      var cmt = el('p', 'cmt');
      body.appendChild(cmt);
      row.appendChild(body);
      li.appendChild(row);

      var uploading = false;
      function paint() {
        var due = parseDay(h.due), chk = parseDay(h.checked), conf = parseDay(h.confirmed);
        cb.checked = !!chk;
        cb.disabled = !editable || !!conf || uploading;
        upBtn.hidden = !!conf;
        upBtn.disabled = uploading;
        if (!uploading) upInfo.textContent = h.photos ? '사진 ' + h.photos + '장 올림' : '';
        li.className = conf ? 'confirmed' : chk ? 'submitted' : (due && daysUntil(due) < 0 ? 'late' : '');
        if (conf) {
          pill.className = 'tag t-ok';
          pill.textContent = '✓ 선생님 확인 ' + short(conf) + (chk ? '' : ' · 체크 안 함');
        } else if (chk) {
          pill.className = 'tag t-wait';
          pill.textContent = '제출함 ' + short(chk) + ' · 확인 기다리는 중';
        } else if (due && daysUntil(due) < 0) {
          pill.className = 'tag t-late';
          pill.textContent = '마감 지남 · ' + short(due);
        } else {
          pill.className = 'tag t-todo';
          pill.textContent = due ? '마감 ' + short(due) + (daysUntil(due) === 0 ? ' · 오늘!' : '') : '아직';
        }
        cmt.hidden = !h.comment;
        cmt.textContent = '';
        if (h.comment) { cmt.appendChild(el('b', null, '선생님')); cmt.appendChild(document.createTextNode(h.comment)); }
      }
      paint();

      file.onchange = function () {
        var files = Array.prototype.slice.call(file.files || []);
        file.value = '';
        if (!files.length) return;
        $('#hw-msg').textContent = '';
        uploading = true;
        paint();
        var i = 0;
        (function next() {
          if (i >= files.length) { uploading = false; paint(); updateCount(); return; }
          upInfo.textContent = '올리는 중 ' + (i + 1) + '/' + files.length + '…';
          shrink(files[i])
            .then(function (b64) {
              if (DEMO) return { ok: true, photos: (h.photos || 0) + 1, checked: h.checked || fmt(today()) };
              return fetch(SCRIPT_URL, {
                method: 'POST',
                headers: { 'Content-Type': 'text/plain;charset=utf-8' },
                body: JSON.stringify({ action: 'photo', title: h.title, due: h.due, data: b64, last: i === files.length - 1 }),
              }).then(function (r) { return r.json(); });
            })
            .then(function (res) {
              if (!res.ok) throw new Error(res.error || '올리기 실패');
              h.photos = res.photos;
              h.checked = res.checked;
              i++;
              next();
            })
            .catch(function (err) {
              uploading = false;
              paint();
              updateCount();
              $('#hw-msg').textContent = (i ? i + '장은 올렸고, ' : '') + '사진을 올리지 못했어요. 다시 시도해 주세요. (' + err.message + ')';
            });
        })();
      };

      cb.onchange = function () {
        var want = cb.checked, before = h.checked;
        h.checked = want ? fmt(today()) : '';
        paint();
        updateCount();
        $('#hw-msg').textContent = '';
        if (DEMO) return;
        cb.disabled = true;
        // text/plain 으로 보내야 구글 서버가 다른 사이트의 요청을 받아 줘요 (CORS)
        fetch(SCRIPT_URL, {
          method: 'POST',
          headers: { 'Content-Type': 'text/plain;charset=utf-8' },
          body: JSON.stringify({ title: h.title, due: h.due, done: want }),
        })
          .then(function (r) { return r.json(); })
          .then(function (res) {
            if (!res.ok) throw new Error(res.error || '저장 실패');
            h.checked = res.checked;
          })
          .catch(function (err) {
            h.checked = before; // 실패하면 원래대로
            $('#hw-msg').textContent = '체크가 저장되지 않았어요. 다시 눌러 주세요. (' + err.message + ')';
          })
          .then(function () { paint(); updateCount(); });
      };
      box.appendChild(li);
    });
  }

  /* ───── 사진 줄이기: 긴 변 1600px JPEG (폰 사진 3~5MB → 약 0.3~0.5MB) ───── */
  function shrink(f) {
    return new Promise(function (resolve, reject) {
      var url = URL.createObjectURL(f);
      var img = new Image();
      img.onload = function () {
        var max = 1600, w = img.naturalWidth, h = img.naturalHeight;
        var k = Math.min(1, max / Math.max(w, h));
        var c = document.createElement('canvas');
        c.width = Math.round(w * k);
        c.height = Math.round(h * k);
        var ctx = c.getContext('2d');
        ctx.fillStyle = '#fff';
        ctx.fillRect(0, 0, c.width, c.height);
        ctx.drawImage(img, 0, 0, c.width, c.height);
        URL.revokeObjectURL(url);
        resolve(c.toDataURL('image/jpeg', 0.82).split(',')[1]);
      };
      img.onerror = function () { URL.revokeObjectURL(url); reject(new Error('사진 파일을 읽을 수 없어요')); };
      img.src = url;
    });
  }

  $('#demo-note').hidden = !DEMO;
  load();
})();

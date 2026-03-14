window.addEventListener('DOMContentLoaded', function () {

  let currentTab = 'text';

  document.querySelectorAll('.tab').forEach(function (tab) {
    tab.addEventListener('click', function () {
      document.querySelectorAll('.tab').forEach(t => t.classList.remove('active'));
      document.querySelectorAll('.tab-content').forEach(c => c.classList.remove('active'));
      tab.classList.add('active');
      currentTab = tab.dataset.tab;
      document.getElementById('tab-' + currentTab).classList.add('active');
    });
  });

  document.getElementById('resumeText').addEventListener('input', function () {
    var w = this.value.trim() === '' ? 0 : this.value.trim().split(/\s+/).length;
    document.getElementById('resumeWordCount').textContent = w + ' words';
  });

  document.getElementById('jobDescription').addEventListener('input', function () {
    var w = this.value.trim() === '' ? 0 : this.value.trim().split(/\s+/).length;
    document.getElementById('jobWordCount').textContent = w + ' words';
  });

  var uploadArea = document.getElementById('uploadArea');
  var pdfInput   = document.getElementById('pdfFile');

  uploadArea.addEventListener('dragover', function (e) { e.preventDefault(); uploadArea.classList.add('drag-over'); });
  uploadArea.addEventListener('dragleave', function () { uploadArea.classList.remove('drag-over'); });
  uploadArea.addEventListener('drop', function (e) {
    e.preventDefault();
    uploadArea.classList.remove('drag-over');
    var file = e.dataTransfer.files[0];
    if (file && file.type === 'application/pdf') setFile(file);
    else alert('Please drop a PDF file.');
  });
  pdfInput.addEventListener('change', function () {
    if (pdfInput.files[0]) setFile(pdfInput.files[0]);
  });

  function setFile(file) {
    document.getElementById('fileInfo').textContent = '📎 ' + file.name + ' (' + (file.size / 1024).toFixed(1) + ' KB)';
  }

  window.analyzeResume = async function () {
    var jobDescription = document.getElementById('jobDescription').value.trim();
    if (!jobDescription) { alert('Please enter a job description.'); return; }

    if (currentTab === 'text') {
      var resumeText = document.getElementById('resumeText').value.trim();
      if (!resumeText) { alert('Please paste your resume text.'); return; }
      await send('/api/analyze', JSON.stringify({ resumeText, jobDescription }), 'json', false);
    } else {
      var file = pdfInput.files[0];
      if (!file) { alert('Please select a PDF file.'); return; }
      var fd = new FormData();
      fd.append('resume', file);
      fd.append('jobDescription', jobDescription);
      await send('/api/analyze-pdf', fd, 'form', true);
    }
  };

  async function send(url, body, type, isPdf) {
    setLoading(true);
    try {
      var opts = { method: 'POST', body: body };
      if (type === 'json') opts.headers = { 'Content-Type': 'application/json' };
      var res  = await fetch(url, opts);
      var data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Analysis failed.');
      displayResults(data, isPdf);
    } catch (err) {
      alert('Error: ' + err.message);
    } finally {
      setLoading(false);
    }
  }

  function setLoading(on) {
    document.getElementById('analyzeBtn').disabled = on;
    document.getElementById('btnText').classList.toggle('hidden', on);
    document.getElementById('btnLoader').classList.toggle('hidden', !on);
  }

  function displayResults(data, isPdf) {
    document.getElementById('resultsSection').classList.remove('hidden');
    document.getElementById('resultsSection').scrollIntoView({ behavior: 'smooth', block: 'start' });

    var score = data.atsScore;
    document.getElementById('atsScore').textContent = score;
    var ring = document.getElementById('atsRing');
    ring.style.strokeDashoffset = 314 - (score / 100) * 314;
    ring.style.stroke = scoreColor(score);
    var b = scoreBadge(score);
    var badge = document.getElementById('atsBadge');
    badge.textContent = b.label;
    badge.style.background = b.cls.bg;
    badge.style.color = b.cls.text;

    animateBar('keywordBar',    data.keywordScore);
    animateBar('skillMatchBar', data.skillMatchPercent);
    animateBar('similarityBar', data.similarityScore);
    document.getElementById('keywordScore').textContent    = data.keywordScore + '%';
    document.getElementById('skillMatchScore').textContent = data.skillMatchPercent + '%';
    document.getElementById('similarityScore').textContent = data.similarityScore + '%';
    document.getElementById('skillMatchDesc').textContent  = data.matchedSkillsCount + ' of ' + data.allJobSkillsCount + ' required skills';

    document.getElementById('sectionScoreInline').textContent = data.sectionScore + '%';
    document.getElementById('wordCountDisplay').textContent   = data.wordCount;
    document.getElementById('skillsRequired').textContent     = data.allJobSkillsCount;
    document.getElementById('skillsFound').textContent        = data.matchedSkillsCount;

    var hint = document.getElementById('wordRangeHint');
    if (data.wordCount < 300)       { hint.textContent = '⚠️ Too short'; hint.style.color = '#f59e0b'; }
    else if (data.wordCount > 1200) { hint.textContent = '⚠️ Too long';  hint.style.color = '#f59e0b'; }
    else                            { hint.textContent = '✅ Good';       hint.style.color = '#10b981'; }

    var rewriteList = document.getElementById('rewriteList');
    rewriteList.innerHTML = '';
    if (data.rewriteSuggestions && data.rewriteSuggestions.length > 0) {
      data.rewriteSuggestions.forEach(function (r) {
        var div = document.createElement('div');
        div.className = 'rewrite-item';
        var html = '<div class="rewrite-label before">❌ Original</div>';
        html += '<div class="rewrite-text before">' + escHtml(r.original) + '</div>';
        if (r.improved && r.improved !== r.original) {
          html += '<div class="rewrite-label after">✅ Improved</div>';
          html += '<div class="rewrite-text after">' + escHtml(r.improved) + '</div>';
        }
        html += '<div class="rewrite-label tip">💡 Tip</div>';
        html += '<div class="rewrite-text tip">' + escHtml(r.tip) + '</div>';
        div.innerHTML = html;
        rewriteList.appendChild(div);
      });
    } else {
      rewriteList.innerHTML = '<div class="rewrite-text tip">✅ No weak bullets detected — your writing looks strong!</div>';
    }

    var aiList = document.getElementById('aiSuggestionsList');
    aiList.innerHTML = '';
    if (data.aiSuggestions && data.aiSuggestions.length > 0) {
      data.aiSuggestions.forEach(function (s) {
        var li = document.createElement('li');
        li.className = 'ai-suggestion-item';
        li.innerHTML = '<span>💡</span><span>' + escHtml(s) + '</span>';
        aiList.appendChild(li);
      });
    } else {
      aiList.innerHTML = '<li class="ai-suggestion-item"><span>✅</span><span>Your resume looks well-optimized!</span></li>';
    }

    renderSuggestions('qualityFeedbackList', data.qualityFeedback);
    renderSuggestions('suggestionsList', data.suggestions);

    var expBlock = document.getElementById('expansionBlock');
    var expList  = document.getElementById('expansionTipsList');
    expList.innerHTML = '';
    if (data.sectionExpansionTips && data.sectionExpansionTips.length > 0) {
      expBlock.classList.remove('hidden');
      data.sectionExpansionTips.forEach(function (t) {
        var div = document.createElement('div');
        div.className = 'expansion-item';
        div.innerHTML = '<span class="expansion-section">' + escHtml(t.section) + '</span><span class="expansion-tip">' + escHtml(t.tip) + '</span>';
        expList.appendChild(div);
      });
    } else {
      expBlock.classList.add('hidden');
    }

    var sectionNames = {
      experience: 'Work Experience', education: 'Education', skills: 'Skills',
      contact: 'Contact Info', achievements: 'Achievements', projects: 'Projects'
    };
    var sectionsGrid = document.getElementById('sectionsGrid');
    sectionsGrid.innerHTML = '';
    Object.entries(data.sectionAnalysis).forEach(function (e) {
      var key = e[0], found = e[1];
      var div = document.createElement('div');
      div.className = 'section-item ' + (found ? 'found' : 'missing');
      div.innerHTML = '<span class="section-dot ' + (found ? 'found' : 'missing') + '"></span><span>' + (found ? '✅' : '❌') + ' ' + (sectionNames[key] || key) + '</span>';
      sectionsGrid.appendChild(div);
    });

    var barsEl = document.getElementById('skillCategoryBars');
    barsEl.innerHTML = '';
    if (data.categoryMatch) {
      Object.entries(data.categoryMatch).forEach(function (entry) {
        var cat = entry[0], m = entry[1];
        if (m.required === 0 && m.skills.length === 0) return;
        var pct        = m.required > 0 ? Math.round((m.found / m.required) * 100) : (m.skills.length > 0 ? 100 : 0);
        var color      = pct >= 70 ? '#10b981' : pct >= 40 ? '#f59e0b' : '#ef4444';
        var countLabel = m.required > 0 ? (m.found + '/' + m.required + ' required') : (m.skills.length + ' found');
        var tagsHtml   = '';
        (m.skills || []).forEach(function (s) { tagsHtml += '<span class="tag skill">' + escHtml(s) + '</span>'; });
        (m.missingSkills || []).slice(0, 5).forEach(function (s) { tagsHtml += '<span class="tag missing">+ ' + escHtml(s) + '</span>'; });
        if (!tagsHtml) tagsHtml = '<span class="tag empty">None detected</span>';
        var row = document.createElement('div');
        row.className = 'skill-cat-row';
        row.innerHTML =
          '<div class="skill-cat-header">' +
            '<span class="skill-cat-name">' + escHtml(cat) + '</span>' +
            '<span class="skill-cat-count">' + countLabel + '</span>' +
          '</div>' +
          '<div class="skill-cat-bar-wrap">' +
            '<div class="skill-cat-bar" style="width:0%;background:' + color + '" data-width="' + Math.min(pct, 100) + '"></div>' +
          '</div>' +
          '<div class="skill-cat-tags">' + tagsHtml + '</div>';
        barsEl.appendChild(row);
      });
      setTimeout(function () {
        document.querySelectorAll('.skill-cat-bar').forEach(function (bar) {
          bar.style.width = bar.dataset.width + '%';
        });
      }, 150);
    }

    var matchedEl = document.getElementById('matchedKeywords');
    matchedEl.innerHTML = '';
    document.getElementById('matchedCount').textContent = '(' + data.matchedKeywords.length + ')';
    if (data.matchedKeywords.length === 0) {
      matchedEl.innerHTML = '<p style="color:var(--text-muted);font-size:0.85rem;">No matches found.</p>';
    } else {
      data.matchedKeywords.forEach(function (kw) {
        var s = document.createElement('span');
        s.className = 'tag matched';
        s.textContent = kw;
        matchedEl.appendChild(s);
      });
    }

    var missingEl = document.getElementById('missingKeywords');
    missingEl.innerHTML = '';
    document.getElementById('missingCount').textContent = '(' + data.missingKeywords.length + ')';
    if (data.missingKeywords.length === 0) {
      missingEl.innerHTML = '<p style="color:var(--success);font-size:0.85rem;">No missing keywords — great coverage!</p>';
    } else {
      data.missingKeywords.forEach(function (kw) {
        var s = document.createElement('span');
        s.className = 'tag missing';
        s.textContent = kw;
        missingEl.appendChild(s);
      });
    }

    if (isPdf && data.extractedText) {
      document.getElementById('extractedBlock').classList.remove('hidden');
      document.getElementById('extractedText').textContent = data.extractedText;
    } else {
      document.getElementById('extractedBlock').classList.add('hidden');
    }
  }

  function renderSuggestions(id, items) {
    var icons = { success: '✅', warning: '⚠️', error: '❌', info: 'ℹ️' };
    var list = document.getElementById(id);
    list.innerHTML = '';
    (items || []).forEach(function (s) {
      var li = document.createElement('li');
      li.className = 'suggestion-item ' + s.type;
      li.innerHTML = '<span class="suggestion-icon">' + icons[s.type] + '</span><span>' + escHtml(s.text) + '</span>';
      list.appendChild(li);
    });
  }

  function animateBar(id, value) {
    setTimeout(function () {
      var b = document.getElementById(id);
      b.style.width = Math.min(value, 100) + '%';
      b.style.background = scoreColor(value);
    }, 100);
  }

  function scoreColor(s) {
    if (s >= 80) return '#10b981';
    if (s >= 60) return '#f59e0b';
    return '#ef4444';
  }

  function scoreBadge(s) {
    if (s >= 80) return { label: 'Excellent', cls: { bg: '#d1fae5', text: '#065f46' } };
    if (s >= 65) return { label: 'Good',      cls: { bg: '#dbeafe', text: '#1e40af' } };
    if (s >= 45) return { label: 'Fair',       cls: { bg: '#fef3c7', text: '#92400e' } };
    return              { label: 'Needs Work', cls: { bg: '#fee2e2', text: '#991b1b' } };
  }

  function escHtml(str) {
    return (str || '').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
  }

  window.resetAnalysis = function () {
    document.getElementById('resultsSection').classList.add('hidden');
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

});
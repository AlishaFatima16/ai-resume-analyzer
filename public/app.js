// =============================================
//  Resume Analyzer — Frontend Logic
// =============================================

let currentTab = 'text';

// ── Tab Switching ──────────────────────────
document.querySelectorAll('.tab').forEach(tab => {
  tab.addEventListener('click', () => {
    document.querySelectorAll('.tab').forEach(t => t.classList.remove('active'));
    document.querySelectorAll('.tab-content').forEach(c => c.classList.remove('active'));
    tab.classList.add('active');
    currentTab = tab.dataset.tab;
    document.getElementById(`tab-${currentTab}`).classList.add('active');
  });
});

// ── Word Count Counters ────────────────────
function countWords(text) {
  return text.trim() === '' ? 0 : text.trim().split(/\s+/).length;
}

document.getElementById('resumeText').addEventListener('input', function () {
  document.getElementById('resumeWordCount').textContent = `${countWords(this.value)} words`;
});
document.getElementById('jobDescription').addEventListener('input', function () {
  document.getElementById('jobWordCount').textContent = `${countWords(this.value)} words`;
});

// ── PDF Drag & Drop ────────────────────────
const uploadArea = document.getElementById('uploadArea');
const pdfInput   = document.getElementById('pdfFile');

uploadArea.addEventListener('dragover', e => { e.preventDefault(); uploadArea.classList.add('drag-over'); });
uploadArea.addEventListener('dragleave', () => uploadArea.classList.remove('drag-over'));
uploadArea.addEventListener('drop', e => {
  e.preventDefault();
  uploadArea.classList.remove('drag-over');
  const file = e.dataTransfer.files[0];
  if (file && file.type === 'application/pdf') setFile(file);
  else alert('Please drop a PDF file.');
});
uploadArea.addEventListener('click', () => pdfInput.click());
pdfInput.addEventListener('change', () => { if (pdfInput.files[0]) setFile(pdfInput.files[0]); });

function setFile(file) {
  document.getElementById('fileInfo').textContent = `📎 ${file.name} (${(file.size / 1024).toFixed(1)} KB)`;
}

// ── Main Analyze Function ──────────────────
async function analyzeResume() {
  const jobDescription = document.getElementById('jobDescription').value.trim();
  if (!jobDescription) { alert('Please enter a job description.'); return; }

  if (currentTab === 'text') {
    const resumeText = document.getElementById('resumeText').value.trim();
    if (!resumeText) { alert('Please paste your resume text.'); return; }
    await analyzeText(resumeText, jobDescription);
  } else {
    const file = pdfInput.files[0];
    if (!file) { alert('Please select a PDF file.'); return; }
    await analyzePDF(file, jobDescription);
  }
}

async function analyzeText(resumeText, jobDescription) {
  setLoading(true);
  try {
    const res = await fetch('/api/analyze', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ resumeText, jobDescription })
    });
    const data = await res.json();
    if (!res.ok) throw new Error(data.error || 'Analysis failed.');
    displayResults(data, false);
  } catch (err) {
    alert('Error: ' + err.message);
  } finally {
    setLoading(false);
  }
}

async function analyzePDF(file, jobDescription) {
  setLoading(true);
  try {
    const formData = new FormData();
    formData.append('resume', file);
    formData.append('jobDescription', jobDescription);

    const res = await fetch('/api/analyze-pdf', { method: 'POST', body: formData });
    const data = await res.json();
    if (!res.ok) throw new Error(data.error || 'Analysis failed.');
    displayResults(data, true);
  } catch (err) {
    alert('Error: ' + err.message);
  } finally {
    setLoading(false);
  }
}

// ── Loading State ──────────────────────────
function setLoading(loading) {
  const btn    = document.getElementById('analyzeBtn');
  const text   = document.getElementById('btnText');
  const loader = document.getElementById('btnLoader');
  btn.disabled = loading;
  text.classList.toggle('hidden', loading);
  loader.classList.toggle('hidden', !loading);
}

// ── Display Results ────────────────────────
function displayResults(data, isPdf) {
  // Scroll to results
  document.getElementById('resultsSection').classList.remove('hidden');
  document.getElementById('resultsSection').scrollIntoView({ behavior: 'smooth', block: 'start' });

  // ATS Score ring
  const score = data.atsScore;
  document.getElementById('atsScore').textContent = score;
  const circumference = 314;
  const offset = circumference - (score / 100) * circumference;
  const ring = document.getElementById('atsRing');
  ring.style.strokeDashoffset = offset;
  ring.style.stroke = scoreColor(score);

  // Badge
  const badge = document.getElementById('atsBadge');
  const { label, cls } = scoreBadge(score);
  badge.textContent = label;
  badge.style.background = cls.bg;
  badge.style.color = cls.text;

  // Keyword & Section bars
  animateBar('keywordBar', data.keywordScore);
  animateBar('sectionBar', data.sectionScore);
  document.getElementById('keywordScore').textContent = data.keywordScore + '%';
  document.getElementById('sectionScore').textContent = data.sectionScore + '%';

  // Word count
  document.getElementById('wordCountDisplay').textContent = data.wordCount;
  const hint = document.getElementById('wordRangeHint');
  if (data.wordCount < 300) { hint.textContent = '⚠️ Too short'; hint.style.color = '#f59e0b'; }
  else if (data.wordCount > 1200) { hint.textContent = '⚠️ Too long'; hint.style.color = '#f59e0b'; }
  else { hint.textContent = '✅ Good length'; hint.style.color = '#10b981'; }

  // Suggestions
  const suggList = document.getElementById('suggestionsList');
  suggList.innerHTML = '';
  const icons = { success: '✅', warning: '⚠️', error: '❌', info: 'ℹ️' };
  data.suggestions.forEach(s => {
    const li = document.createElement('li');
    li.className = `suggestion-item ${s.type}`;
    li.innerHTML = `<span class="suggestion-icon">${icons[s.type]}</span><span>${s.text}</span>`;
    suggList.appendChild(li);
  });

  // Sections
  const sectionNames = {
    experience: 'Work Experience',
    education: 'Education',
    skills: 'Skills',
    contact: 'Contact Info',
    achievements: 'Achievements'
  };
  const sectionsGrid = document.getElementById('sectionsGrid');
  sectionsGrid.innerHTML = '';
  Object.entries(data.sectionAnalysis).forEach(([key, found]) => {
    const div = document.createElement('div');
    div.className = `section-item ${found ? 'found' : 'missing'}`;
    div.innerHTML = `
      <span class="section-dot ${found ? 'found' : 'missing'}"></span>
      <span>${found ? '✅' : '❌'} ${sectionNames[key] || key}</span>
    `;
    sectionsGrid.appendChild(div);
  });

  // Matched keywords
  const matchedEl = document.getElementById('matchedKeywords');
  matchedEl.innerHTML = '';
  document.getElementById('matchedCount').textContent = `(${data.matchedKeywords.length})`;
  data.matchedKeywords.forEach(kw => {
    const span = document.createElement('span');
    span.className = 'tag matched';
    span.textContent = kw;
    matchedEl.appendChild(span);
  });
  if (data.matchedKeywords.length === 0) {
    matchedEl.innerHTML = '<p style="color:var(--text-muted);font-size:0.85rem;">No keyword matches found.</p>';
  }

  // Missing keywords
  const missingEl = document.getElementById('missingKeywords');
  missingEl.innerHTML = '';
  document.getElementById('missingCount').textContent = `(${data.missingKeywords.length})`;
  data.missingKeywords.forEach(kw => {
    const span = document.createElement('span');
    span.className = 'tag missing';
    span.textContent = kw;
    missingEl.appendChild(span);
  });
  if (data.missingKeywords.length === 0) {
    missingEl.innerHTML = '<p style="color:var(--success);font-size:0.85rem;">No missing keywords — great match!</p>';
  }

  // Matched phrases
  const phrasesEl = document.getElementById('matchedPhrases');
  phrasesEl.innerHTML = '';
  if (data.matchedPhrases && data.matchedPhrases.length > 0) {
    document.getElementById('phrasesBlock').classList.remove('hidden');
    data.matchedPhrases.forEach(ph => {
      const span = document.createElement('span');
      span.className = 'tag phrase';
      span.textContent = ph;
      phrasesEl.appendChild(span);
    });
  } else {
    document.getElementById('phrasesBlock').classList.add('hidden');
  }

  // Extracted PDF text
  if (isPdf && data.extractedText) {
    document.getElementById('extractedBlock').classList.remove('hidden');
    document.getElementById('extractedText').textContent = data.extractedText;
  } else {
    document.getElementById('extractedBlock').classList.add('hidden');
  }
}

// ── Helpers ────────────────────────────────
function animateBar(id, value) {
  setTimeout(() => {
    document.getElementById(id).style.width = Math.min(value, 100) + '%';
    document.getElementById(id).style.background = scoreColor(value);
  }, 100);
}

function scoreColor(score) {
  if (score >= 80) return '#10b981';
  if (score >= 60) return '#f59e0b';
  return '#ef4444';
}

function scoreBadge(score) {
  if (score >= 80) return { label: 'Excellent', cls: { bg: '#d1fae5', text: '#065f46' } };
  if (score >= 65) return { label: 'Good',      cls: { bg: '#dbeafe', text: '#1e40af' } };
  if (score >= 45) return { label: 'Fair',       cls: { bg: '#fef3c7', text: '#92400e' } };
  return                  { label: 'Needs Work', cls: { bg: '#fee2e2', text: '#991b1b' } };
}

function resetAnalysis() {
  document.getElementById('resultsSection').classList.add('hidden');
  window.scrollTo({ top: 0, behavior: 'smooth' });
}
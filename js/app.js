/* js/app.js */

// State
let tasks = JSON.parse(localStorage.getItem('todo_vcs_tasks')) || [];
let commits = JSON.parse(localStorage.getItem('todo_vcs_commits')) || [];
let currentFilter = 'all';
let currentSort = 'none';

// DOM Nodes
const refs = {
    themeBtn: document.getElementById('theme-toggle'),
    input: document.getElementById('task-input'),
    btn: document.getElementById('add-btn'),
    cat: document.getElementById('task-category'),
    prio: document.getElementById('task-priority'),
    date: document.getElementById('task-due-date'),
    time: document.getElementById('task-due-time'),
    list: document.getElementById('task-list'),
    empty: document.getElementById('empty-state'),
    filters: document.getElementById('filters'),
    sorts: document.getElementById('task-sort'),
    total: document.getElementById('stat-total'),
    active: document.getElementById('stat-active'),
    completed: document.getElementById('stat-completed'),
    progress: document.getElementById('progress-bar'),
    panel: document.getElementById('commit-panel'),
    panelToggle: document.getElementById('commit-panel-toggle'),
    commitList: document.getElementById('commit-list'),
    commitCount: document.getElementById('header-commit-count')
};

// --- Theme Management ---
function initTheme() {
    const saved = localStorage.getItem('todo_theme');
    if (saved) {
        document.documentElement.setAttribute('data-theme', saved);
    } else {
        const prefersDark = window.matchMedia('(prefers-color-scheme: dark)').matches;
        if(prefersDark) document.documentElement.setAttribute('data-theme', 'dark');
    }
}

refs.themeBtn.addEventListener('click', () => {
    const current = document.documentElement.getAttribute('data-theme');
    const target = current === 'dark' ? 'light' : 'dark';
    document.documentElement.setAttribute('data-theme', target);
    localStorage.setItem('todo_theme', target);
});

// --- VCS / Git Features ---
function genHash() {
    return Math.random().toString(16).substring(2, 9);
}

function addCommit(msg) {
    const hash = genHash();
    const d = new Date();
    const time = `${d.getHours().toString().padStart(2, '0')}:${d.getMinutes().toString().padStart(2, '0')}`;
    commits.unshift({ hash, msg, time });
    saveData();
    renderCommits();
}

function renderCommits() {
    refs.commitList.innerHTML = '';
    commits.forEach(c => {
        const div = document.createElement('div');
        div.className = 'commit-item';
        div.innerHTML = `
            <span class="commit-hash">${c.hash}</span>
            <span class="commit-msg" title="${escape(c.msg)}">${escape(c.msg)}</span>
            <span class="commit-time">${c.time}</span>
        `;
        refs.commitList.appendChild(div);
    });
    refs.commitCount.textContent = `${commits.length} commits`;
}

// --- Data Operations ---
function saveData() {
    localStorage.setItem('todo_vcs_tasks', JSON.stringify(tasks));
    localStorage.setItem('todo_vcs_commits', JSON.stringify(commits));
}

function addTask() {
    const title = refs.input.value.trim();
    if(!title) return;
    
    const newTask = {
        id: Date.now().toString(),
        title,
        category: refs.cat.value,
        priority: refs.prio.value,
        dueDate: refs.date.value,
        dueTime: refs.time.value,
        completed: false,
        createdAt: Date.now()
    };
    
    tasks.unshift(newTask);
    addCommit(`feat: add task "${title}"`);
    refs.input.value = '';
    refs.date.value = '';
    refs.time.value = '';
    updateApp();
}

window.deleteTask = function(id) {
    if(!confirm("Are you sure you want to delete this task?")) return;
    const task = tasks.find(t => t.id === id);
    if(!task) return;
    
    const el = document.querySelector(`li[data-id="${id}"]`);
    el.classList.add('removing');
    
    setTimeout(() => {
        tasks = tasks.filter(t => t.id !== id);
        addCommit(`refactor: drop task "${task.title}"`);
        updateApp();
    }, 300);
}

window.toggleTask = function(id) {
    const task = tasks.find(t => t.id === id);
    if(task) {
        task.completed = !task.completed;
        addCommit(`fix: set task "${task.title}" to ${task.completed ? 'completed' : 'active'}`);
        updateApp();
    }
}

window.editTaskTrigger = function(id) {
    const el = document.querySelector(`li[data-id="${id}"]`);
    el.classList.add('editing');
    const input = el.querySelector('.task-edit-input');
    input.focus();
    input.value = input.value; // Move cursor
}

window.saveEdit = function(id, val, inputEl) {
    const task = tasks.find(t => t.id === id);
    const newVal = val.trim();
    const el = document.querySelector(`li[data-id="${id}"]`);
    
    if(!newVal || newVal === task.title) {
        el.classList.remove('editing');
        inputEl.value = task.title;
        return;
    }
    
    const oldTitle = task.title;
    task.title = newVal;
    el.classList.remove('editing');
    addCommit(`chore: rename task "${oldTitle}" to "${newVal}"`);
    updateApp();
}

window.editKey = function(e, id, inputEl) {
    if(e.key === 'Enter') saveEdit(id, inputEl.value, inputEl);
    if(e.key === 'Escape') {
        const t = tasks.find(x => x.id === id);
        inputEl.value = t.title;
        document.querySelector(`li[data-id="${id}"]`).classList.remove('editing');
    }
}

// --- Rendering ---
const escape = (str) => {
    const p = document.createElement('p');
    p.textContent = str;
    return p.innerHTML;
};

const formatDateTime = (dateStr, timeStr) => {
    if (!dateStr && !timeStr) return '';
    let res = '';
    if (dateStr) {
        const parts = dateStr.split('-');
        const d = new Date(parts[0], parts[1] - 1, parts[2]);
        res += d.toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' });
    }
    if (timeStr) {
        let [hours, minutes] = timeStr.split(':');
        let h = parseInt(hours);
        let ampm = h >= 12 ? 'PM' : 'AM';
        h = h % 12;
        h = h ? h : 12;
        let timeFormatted = `${h.toString().padStart(2, '0')}:${minutes} ${ampm}`;
        res += res ? ` at ${timeFormatted}` : timeFormatted;
    }
    return res;
};

function getFilteredTasks() {
    let filtered = tasks;
    if(currentFilter === 'active') filtered = tasks.filter(t => !t.completed);
    if(currentFilter === 'completed') filtered = tasks.filter(t => t.completed);
    
    // Sort
    if(currentSort === 'none') {
        filtered = [...filtered].sort((a,b) => b.createdAt - a.createdAt);
    } else {
        filtered = [...filtered].sort((a,b) => {
            if(currentSort === 'priority') {
                const map = { "High": 3, "Medium": 2, "Low": 1 };
                return map[b.priority] - map[a.priority];
            }
            if(currentSort === 'category') {
                return a.category.localeCompare(b.category);
            }
        });
    }
    return filtered;
}

function updateApp() {
    saveData();
    const displayTasks = getFilteredTasks();
    
    refs.list.innerHTML = '';
    if(displayTasks.length === 0) {
        refs.list.style.display = 'none';
        refs.empty.style.display = 'block';
    } else {
        refs.list.style.display = 'block';
        refs.empty.style.display = 'none';
        
        displayTasks.forEach(t => {
            const li = document.createElement('li');
            li.className = `task-item ${t.completed ? 'completed' : ''}`;
            li.dataset.id = t.id;
            
            const dueDateHtml = (t.dueDate || t.dueTime) ? 
                `<span class="due-date">
                    <svg width="14" height="14" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M8 7V3m8 4V3m-9 8h10M5 21h14a2 2 0 002-2V7a2 2 0 00-2-2H5a2 2 0 00-2 2v12a2 2 0 002 2z"></path></svg>
                    ${formatDateTime(t.dueDate, t.dueTime)}
                </span>` : '';
                
            li.innerHTML = `
                <div class="checkbox-wrapper">
                    <input type="checkbox" title="Mark Checkbox" class="custom-checkbox" ${t.completed ? 'checked' : ''} onchange="toggleTask('${t.id}')">
                </div>
                <div class="task-content">
                    <div class="task-header">
                        <span class="task-title" ondblclick="editTaskTrigger('${t.id}')" title="Double click to edit">${escape(t.title)}</span>
                        <button class="delete-btn" title="Delete Task" onclick="deleteTask('${t.id}')">
                            <svg width="20" height="20" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M19 7l-.867 12.142A2 2 0 0116.138 21H7.862a2 2 0 01-1.995-1.858L5 7m5 4v6m4-6v6m1-10V4a1 1 0 00-1-1h-4a1 1 0 00-1 1v3M4 7h16"></path></svg>
                        </button>
                    </div>
                    <input type="text" class="task-edit-input" value="${escape(t.title)}" onblur="saveEdit('${t.id}', this.value, this)" onkeyup="editKey(event, '${t.id}', this)">
                    <div class="task-meta">
                        <span class="badge badge-cat-${t.category.toLowerCase()}">${t.category}</span>
                        <span class="badge badge-prio-${t.priority.toLowerCase()}">${t.priority}</span>
                        ${dueDateHtml}
                    </div>
                </div>
            `;
            refs.list.appendChild(li);
        });
    }
    
    // Stats
    const tot = displayTasks.length;
    const comp = displayTasks.filter(x => x.completed).length;
    refs.total.innerText = tot;
    refs.completed.innerText = comp;
    refs.active.innerText = tot - comp;
    
    const pct = tot === 0 ? 0 : (comp / tot) * 100;
    refs.progress.style.width = `${pct}%`;
}

// --- Events ---
refs.btn.addEventListener('click', addTask);
refs.input.addEventListener('keypress', e => { if(e.key === 'Enter') addTask(); });

refs.filters.addEventListener('click', e => {
    if(e.target.classList.contains('filter-btn')) {
        document.querySelectorAll('.filter-btn').forEach(b => b.classList.remove('active'));
        e.target.classList.add('active');
        currentFilter = e.target.dataset.filter;
        updateApp();
    }
});

refs.sorts.addEventListener('change', e => {
    currentSort = e.target.value;
    
    const hints = {
        'none': 'Shows newest tasks first',
        'priority': 'Shows High priority tasks at top, then Medium, then Low',
        'category': 'Groups tasks alphabetically by category (Study, Work, Personal, Other)'
    };
    document.getElementById('sort-hint').textContent = hints[currentSort];
    
    const indicator = document.getElementById('sort-indicator');
    if(currentSort !== 'none') {
        indicator.classList.add('active');
    } else {
        indicator.classList.remove('active');
    }
    
    updateApp();
});

refs.panelToggle.addEventListener('click', () => {
    refs.panel.classList.toggle('open');
});

// --- Boot ---
function init() {
    initTheme();
    if(commits.length === 0) addCommit('Initial commit: setup structured repo');
    renderCommits();
    updateApp();
}

init();

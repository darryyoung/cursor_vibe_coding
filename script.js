document.addEventListener('DOMContentLoaded', () => {
    // State
    let tasks = JSON.parse(localStorage.getItem('readingWatchingTasks')) || [];
    let currentTab = 'book';

    // DOM Elements
    const tabBtns = document.querySelectorAll('.tab-btn');
    const taskInput = document.getElementById('task-input');
    const estimatedDateInput = document.getElementById('estimated-date');
    const addBtn = document.getElementById('add-btn');
    const taskList = document.getElementById('task-list');
    const pendingCountEl = document.getElementById('pending-count');
    const completedCountEl = document.getElementById('completed-count');

    // Initialize
    renderTasks();
    updateStats();

    // Event Listeners
    tabBtns.forEach(btn => {
        btn.addEventListener('click', () => {
            tabBtns.forEach(b => b.classList.remove('active'));
            btn.classList.add('active');
            currentTab = btn.dataset.tab;
            renderTasks();
            updateStats();
        });
    });

    addBtn.addEventListener('click', addTask);
    
    taskInput.addEventListener('keypress', (e) => {
        if (e.key === 'Enter') addTask();
    });

    // Functions
    function addTask() {
        const text = taskInput.value.trim();
        const estimatedDate = estimatedDateInput.value;

        if (!text) {
            alert('请输入任务名称');
            return;
        }

        const newTask = {
            id: Date.now(),
            text: text,
            type: currentTab,
            estimatedDate: estimatedDate || '未设定',
            actualDate: null,
            completed: false,
            createdAt: new Date().toISOString()
        };

        tasks.unshift(newTask); // Add to top
        saveTasks();
        renderTasks();
        updateStats();
        
        // Reset inputs
        taskInput.value = '';
        estimatedDateInput.value = '';
    }

    function toggleTask(id) {
        const task = tasks.find(t => t.id === id);
        if (task) {
            task.completed = !task.completed;
            if (task.completed) {
                const now = new Date();
                const year = now.getFullYear();
                const month = String(now.getMonth() + 1).padStart(2, '0');
                const day = String(now.getDate()).padStart(2, '0');
                task.actualDate = `${year}-${month}-${day}`;
            } else {
                task.actualDate = null;
            }
            saveTasks();
            renderTasks();
            updateStats();
        }
    }

    function deleteTask(id) {
        if (confirm('确定要删除这个任务吗？')) {
            tasks = tasks.filter(t => t.id !== id);
            saveTasks();
            renderTasks();
            updateStats();
        }
    }

    function saveTasks() {
        localStorage.setItem('readingWatchingTasks', JSON.stringify(tasks));
    }

    function renderTasks() {
        taskList.innerHTML = '';
        
        // Filter tasks by current tab
        const currentTasks = tasks.filter(t => t.type === currentTab);

        if (currentTasks.length === 0) {
            taskList.innerHTML = `<li style="text-align:center; color:#999; padding:20px;">暂无${currentTab === 'book' ? '阅读' : '观影'}计划，快来添加吧！</li>`;
            return;
        }

        currentTasks.forEach(task => {
            const li = document.createElement('li');
            li.className = `task-item ${task.completed ? 'completed' : ''}`;
            
            li.innerHTML = `
                <div class="checkbox-wrapper">
                    <input type="checkbox" class="custom-checkbox" ${task.completed ? 'checked' : ''}>
                </div>
                <div class="task-content">
                    <div class="task-text">${escapeHtml(task.text)}</div>
                    <div class="task-meta">
                        <span class="time-badge" title="预计完成时间">📅 预: ${task.estimatedDate}</span>
                        ${task.completed ? `<span class="time-badge" style="color:var(--success-color); background-color:#e6fffa;" title="实际完成时间">✅ 实: ${task.actualDate}</span>` : ''}
                    </div>
                </div>
                <button class="delete-btn" title="删除任务">✕</button>
            `;

            // Event bindings
            const checkbox = li.querySelector('.custom-checkbox');
            checkbox.addEventListener('change', () => toggleTask(task.id));

            const deleteBtn = li.querySelector('.delete-btn');
            deleteBtn.addEventListener('click', () => deleteTask(task.id));

            taskList.appendChild(li);
        });
    }

    function updateStats() {
        const currentTasks = tasks.filter(t => t.type === currentTab);
        const completed = currentTasks.filter(t => t.completed).length;
        const pending = currentTasks.length - completed;

        pendingCountEl.textContent = pending;
        completedCountEl.textContent = completed;
    }

    function escapeHtml(text) {
        const div = document.createElement('div');
        div.textContent = text;
        return div.innerHTML;
    }
});
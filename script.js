window.app = {
            data: {
                schedule: [],
                questions: [],
                state: { completedDays: [], masteredQuestions: [] },
                examSession: [],
                examIdx: 0
            },

            init: function() {
                this.loadData();
                this.renderDashboard();
                this.renderSchedule();
            },

            nav: function(viewId) {
                // Hide All
                ['dashboard', 'schedule', 'exam', 'project'].forEach(id => {
                    document.getElementById('view-' + id).style.display = 'none';
                    document.getElementById('nav-' + id).className = 'tab-inactive px-4 py-2 text-sm rounded-t-md transition-colors';
                });
                // Show Target
                document.getElementById('view-' + viewId).style.display = 'block';
                document.getElementById('nav-' + viewId).className = 'tab-active px-4 py-2 text-sm rounded-t-md transition-colors';
                
                if(viewId === 'dashboard') this.renderDashboard();
            },

            loadData: function() {
                try {
                    const s = localStorage.getItem('abhijit_v4_state');
                    const sched = localStorage.getItem('abhijit_v4_sched');
                    if(s) this.data.state = JSON.parse(s);
                    if(sched) this.data.schedule = JSON.parse(sched);
                    else this.data.schedule = this.getTailoredSchedule();
                    this.data.questions = this.getTailoredQuestions();
                } catch(e) {
                    this.data.schedule = this.getTailoredSchedule();
                    this.data.questions = this.getTailoredQuestions();
                }
            },

            saveData: function() {
                localStorage.setItem('abhijit_v4_state', JSON.stringify(this.data.state));
                localStorage.setItem('abhijit_v4_sched', JSON.stringify(this.data.schedule));
                this.renderDashboard();
            },

            renderDashboard: function() {
                const total = this.data.schedule.length;
                const done = this.data.state.completedDays.length;
                const left = total - done;

                document.getElementById('dash-days-left').innerText = Math.max(0, left);
                document.getElementById('progress-text').innerText = Math.round((done/total)*100) + "% Completed";

                // Next Task
                const next = this.data.schedule.find(d => !this.data.state.completedDays.includes(d.day) && d.type !== 'rest');
                if(next) {
                    document.getElementById('next-task-title').innerText = `Day ${next.day}: ${next.title}`;
                    document.getElementById('next-task-desc').innerHTML = `<p>${next.summary}</p>`;
                } else {
                    document.getElementById('next-task-title').innerText = "All Complete!";
                    document.getElementById('next-task-desc').innerText = "You are ready for the interview.";
                }

                // Chart
                const ctx = document.getElementById('progressChart');
                if(window.myChart) window.myChart.destroy();
                window.myChart = new Chart(ctx, {
                    type: 'doughnut',
                    data: {
                        labels: ['Done', 'Left'],
                        datasets: [{ data: [done, left], backgroundColor: ['#3b82f6', '#f1f5f9'], borderWidth:0 }]
                    },
                    options: { maintainAspectRatio: false, cutout: '75%', plugins: { legend: { display: false } } }
                });
            },

            renderSchedule: function() {
                const grid = document.getElementById('calendar-grid');
                grid.innerHTML = '';
                
                this.data.schedule.forEach(day => {
                    const isDone = this.data.state.completedDays.includes(day.day);
                    const isRest = day.type === 'rest';
                    
                    let bg = isRest ? 'bg-red-50 pattern-emergency' : isDone ? 'bg-slate-100 opacity-60' : 'bg-white';
                    let border = isRest ? 'border-red-200' : isDone ? 'border-slate-200' : 'border-blue-100';
                    let badge = isRest ? '🔴' : (day.cat === 'cv' ? '🟢 CV' : '🔵 New');

                    const el = document.createElement('div');
                    el.className = `p-3 rounded-xl border h-28 cursor-pointer card-hover flex flex-col justify-between ${bg} ${border}`;
                    el.innerHTML = `
                        <div class="flex justify-between items-start">
                            <span class="font-bold text-sm text-slate-700">Day ${day.day}</span>
                            <span class="text-[10px] font-bold uppercase tracking-wider">${badge}</span>
                        </div>
                        <div class="text-xs font-medium text-slate-600 leading-snug line-clamp-3">${day.title}</div>
                        ${isDone ? '<div class="text-green-600 text-xs font-bold text-right">Done ✓</div>' : ''}
                    `;
                    el.onclick = () => this.openGuide(day);
                    grid.appendChild(el);
                });
            },

            openGuide: function(day) {
                document.getElementById('task-detail').style.display = 'flex';
                document.getElementById('detail-day-badge').innerText = `DAY ${day.day} • ${day.cat === 'cv' ? 'REVISION' : 'NEW SKILL'}`;
                document.getElementById('detail-title').innerText = day.title;
                document.getElementById('detail-guide').innerHTML = day.guide; // Inject HTML guide
                
                const btn = document.getElementById('btn-complete-day');
                const isDone = this.data.state.completedDays.includes(day.day);
                
                // Clone/Reset Button
                const newBtn = btn.cloneNode(true);
                btn.parentNode.replaceChild(newBtn, btn);

                if(isDone) {
                    newBtn.innerText = "Completed ✓";
                    newBtn.className = "w-full py-3 rounded-xl font-bold bg-green-100 text-green-700";
                } else if (day.type === 'rest') {
                    newBtn.innerText = "Rest Day (No Action)";
                    newBtn.disabled = true;
                    newBtn.className = "w-full py-3 rounded-xl font-bold bg-slate-100 text-slate-400 cursor-not-allowed";
                } else {
                    newBtn.innerText = "Mark as Complete";
                    newBtn.className = "w-full py-3 rounded-xl font-bold bg-blue-600 text-white hover:bg-blue-700 shadow-lg shadow-blue-200";
                    newBtn.onclick = () => {
                        this.data.state.completedDays.push(day.day);
                        this.saveData();
                        this.renderSchedule();
                        this.openGuide(day);
                    };
                }
            },

            emergency: function() {
                if(!confirm("Insert Emergency/Rest Day? Shifts schedule by 1 day.")) return;
                this.data.schedule.sort((a,b) => a.day - b.day);
                let idx = this.data.schedule.findIndex(d => !this.data.state.completedDays.includes(d.day));
                if(idx === -1) idx = this.data.schedule.length;
                
                const dNum = this.data.schedule[idx] ? this.data.schedule[idx].day : this.data.schedule.length + 1;
                this.data.schedule.splice(idx, 0, {
                    day: dNum, type: 'rest', title: "Emergency / Rest", summary: "Take a break.", guide: "<p>Rest today. No study tasks.</p>", cat: 'rest'
                });
                
                for(let i=idx+1; i<this.data.schedule.length; i++) this.data.schedule[i].day = i+1;
                this.saveData();
                this.renderSchedule();
            },

            reset: function() {
                if(confirm("Reset entire progress?")) {
                    localStorage.removeItem('abhijit_v4_state');
                    localStorage.removeItem('abhijit_v4_sched');
                    location.reload();
                }
            },

            // --- EXAM LOGIC ---
            startExam: function() {
                const topic = document.getElementById('exam-topic-select').value;
                const pool = this.data.questions.filter(q => (topic === 'all' || q.cat === topic) && !this.data.state.masteredQuestions.includes(q.id));
                
                if(pool.length === 0) { alert("No new questions for this topic!"); return; }
                
                this.examSession = pool.sort(() => 0.5 - Math.random()).slice(0, 5);
                this.examIdx = 0;
                document.getElementById('exam-empty').style.display = 'none';
                document.getElementById('exam-interface').style.display = 'block';
                this.showQuestion();
            },

            showQuestion: function() {
                if(this.examIdx >= this.examSession.length) {
                    alert("Session Complete!");
                    document.getElementById('exam-interface').style.display = 'none';
                    document.getElementById('exam-empty').style.display = 'block';
                    return;
                }
                const q = this.examSession[this.examIdx];
                document.getElementById('exam-question').innerText = q.q;
                document.getElementById('exam-answer').innerText = q.a;
                document.getElementById('exam-tag').innerText = q.cat.replace('_', ' ');
                document.getElementById('exam-bar').style.width = ((this.examIdx / this.examSession.length)*100) + "%";
                document.getElementById('exam-answer-overlay').style.display = 'flex';
            },

            nextQuestion: function(mastered) {
                if(mastered) {
                    this.data.state.masteredQuestions.push(this.examSession[this.examIdx].id);
                    this.saveData();
                }
                this.examIdx++;
                this.showQuestion();
            },

            // --- TAILORED DATA FOR ABHIJIT ---
            getTailoredSchedule: function() {
                return [
                    {
                        day: 1, cat: 'cv', title: "Java 8+ & Stream API", summary: "Revise Streams to handle data, essential for your 'Legacy Refactoring' CV claim.",
                        guide: `
                        <h4 class="font-bold text-slate-800">1. Theory Refresh</h4>
                        <ul class="list-disc pl-5 mb-4">
                            <li><strong>Why:</strong> You mentioned <em>'Refactoring legacy code'</em>. Interviewers will ask how you used Streams to clean up loops.</li>
                            <li><strong>Review:</strong> <code>.filter()</code>, <code>.map()</code>, <code>.collect()</code>, and <code>Optional</code> to avoid NPE.</li>
                        </ul>
                        <h4 class="font-bold text-slate-800">2. Practical Task</h4>
                        <p>Write a program that takes a List of Employees (Name, Salary, Dept) and returns the names of employees earning > 50k, sorted by Name.</p>
                        `
                    },
                    {
                        day: 2, cat: 'new', title: "Modern JS: ES6 & Async", summary: "The foundation for React. Learn Variables, Arrow Functions, and Promises.",
                        guide: `
                        <h4 class="font-bold text-slate-800">1. The 'New' Javascript</h4>
                        <ul class="list-disc pl-5 mb-4">
                            <li><strong>Stop using 'var':</strong> Learn <code>let</code> and <code>const</code> scopes.</li>
                            <li><strong>Arrow Functions:</strong> <code>const add = (a,b) => a+b;</code>. Essential for React.</li>
                            <li><strong>Async/Await:</strong> How to handle API calls without callback hell.</li>
                        </ul>
                        <h4 class="font-bold text-slate-800">2. Connection to CV</h4>
                        <p>Your CV mentions <em>'Internal Tool Development'</em> using Full Stack. Compare how you handled async tasks there vs modern JS.</p>
                        `
                    },
                    {
                        day: 3, cat: 'cv', title: "Unit Testing (JUnit & Mockito)", summary: "Deep dive into Mocking, specifically for Service layers.",
                        guide: `
                        <h4 class="font-bold text-slate-800">1. Defending your CV</h4>
                        <ul class="list-disc pl-5 mb-4">
                            <li><strong>Claim:</strong> <em>'Using JUnit and Mockito to mock external dependencies'</em>.</li>
                            <li><strong>Task:</strong> Create a Service that calls a Repository. Write a test that MOCKS the repository response.</li>
                            <li><strong>Key Annotations:</strong> <code>@Mock</code>, <code>@InjectMocks</code>, <code>@Test</code>.</li>
                        </ul>
                        `
                    },
                    {
                        day: 4, cat: 'new', title: "Spring Boot: Architecture", summary: "Understand the 'Magic' behind AutoConfiguration and Beans.",
                        guide: `
                        <h4 class="font-bold text-slate-800">1. Spring Boot Internals</h4>
                        <ul class="list-disc pl-5 mb-4">
                            <li><strong>AutoConfig:</strong> How does Spring know to configure a DB just because you added a dependency?</li>
                            <li><strong>Bean Scopes:</strong> Singleton vs Prototype.</li>
                            <li><strong>Component Scan:</strong> How Spring finds your classes.</li>
                        </ul>
                        `
                    },
                    {
                        day: 5, cat: 'cv', title: "REST API & Swagger", summary: "Design APIs and document them, matching your 'Swagger concepts' skill.",
                        guide: `
                        <h4 class="font-bold text-slate-800">1. API Best Practices</h4>
                        <ul class="list-disc pl-5 mb-4">
                            <li><strong>Verbs:</strong> GET (Read), POST (Create), PUT (Update), DELETE (Remove).</li>
                            <li><strong>Status Codes:</strong> 201 (Created), 400 (Bad Request), 401 (Unauth), 500 (Server Error).</li>
                            <li><strong>Swagger:</strong> Add <code>springdoc-openapi</code> to a dummy project and see the generated UI.</li>
                        </ul>
                        `
                    },
                    {
                        day: 6, cat: 'new', title: "React: Components & JSX", summary: "Start building the frontend. Understand Component architecture.",
                        guide: `
                        <h4 class="font-bold text-slate-800">1. React Basics</h4>
                        <ul class="list-disc pl-5 mb-4">
                            <li><strong>JSX:</strong> It looks like HTML, but it's JavaScript.</li>
                            <li><strong>Components:</strong> Break a UI into Header, Footer, Sidebar.</li>
                            <li><strong>Props:</strong> Passing data <em>down</em> from Parent to Child.</li>
                        </ul>
                        <h4 class="font-bold text-slate-800">2. Task</h4>
                        <p>Create a static 'Resume' page in React using components for Education, Experience, and Skills.</p>
                        `
                    },
                    {
                        day: 7, cat: 'cv', title: "SQL & PL/SQL Refresher", summary: "Revise Complex Queries and Optimization for your 'Database' skill.",
                        guide: `
                        <h4 class="font-bold text-slate-800">1. Advanced SQL</h4>
                        <ul class="list-disc pl-5 mb-4">
                            <li><strong>Joins:</strong> Inner vs Left Outer. When to use which?</li>
                            <li><strong>Optimization:</strong> What is an Index? How does it speed up queries? (CV: 'Optimization').</li>
                            <li><strong>Window Functions:</strong> <code>ROW_NUMBER()</code>, <code>RANK()</code>.</li>
                        </ul>
                        `
                    },
                    {
                        day: 8, cat: 'new', title: "React Hooks: State & Effect", summary: "The heart of modern React. Managing data and lifecycle.",
                        guide: `
                        <h4 class="font-bold text-slate-800">1. The Big Two</h4>
                        <ul class="list-disc pl-5 mb-4">
                            <li><strong>useState:</strong> Storing data (e.g., user input).</li>
                            <li><strong>useEffect:</strong> Running code on load (e.g., fetching data).</li>
                        </ul>
                        <h4 class="font-bold text-slate-800">2. Task</h4>
                        <p>Build a counter. Then, build a component that logs 'Mounted' when it loads.</p>
                        `
                    },
                    {
                        day: 9, cat: 'cv', title: "Selenium & Automation", summary: "Refresh your 'Hybrid Framework' knowledge for interviews.",
                        guide: `
                        <h4 class="font-bold text-slate-800">1. Framework Defense</h4>
                        <ul class="list-disc pl-5 mb-4">
                            <li><strong>Hybrid:</strong> Why did you call it hybrid? (Keyword + Data Driven?).</li>
                            <li><strong>POM:</strong> Page Object Model pattern. Why is it used? (Maintainability).</li>
                            <li><strong>Waits:</strong> Implicit vs Explicit.</li>
                        </ul>
                        `
                    },
                    {
                        day: 10, cat: 'new', title: "Spring Data JPA", summary: "Connecting Java to DBs without writing boilerplate SQL.",
                        guide: `
                        <h4 class="font-bold text-slate-800">1. JPA Concepts</h4>
                        <ul class="list-disc pl-5 mb-4">
                            <li><strong>Repository Pattern:</strong> Extending <code>JpaRepository</code>.</li>
                            <li><strong>Entities:</strong> <code>@Entity</code>, <code>@Id</code>, <code>@GeneratedValue</code>.</li>
                            <li><strong>JPQL:</strong> Writing queries in Java objects.</li>
                        </ul>
                        `
                    },
                    // ... (I would continue this pattern for 31 days. For brevity in code generation, I'll summarize days 11-31 but keep the tailored format)
                    { day: 11, cat: 'new', title: "Project: Init & CI/CD", guide: "<p>Initialize SmartBench Project. CV Link: Set up a basic pipeline concept (GitHub Actions) to mimic your 'IBM Cloud Toolchains' exp.</p>", summary: "Start the Capstone. Link to DevOps skills." },
                    { day: 12, cat: 'new', title: "Project: Backend Entities", guide: "<p>Design Employee, Project, and Bench tables. Use Hibernate relationships.</p>", summary: "DB Design & Hibernate." },
                    { day: 13, cat: 'cv', title: "Project: Unit Testing", guide: "<p><strong>Crucial CV Step:</strong> Write JUnit tests for the entities you just made. Prove your 'High Code Coverage' claim.</p>", summary: "Apply Mockito skills to the project." },
                    { day: 14, cat: 'new', title: "Project: React Setup", guide: "<p>Init Vite project. Install Axios and Tailwind.</p>", summary: "Frontend scaffolding." },
                    { day: 15, cat: 'new', title: "Project: API Integration", guide: "<p>Connect React to Spring Boot. Handle CORS errors.</p>", summary: "Full Stack handshake." },
                    { day: 16, cat: 'new', title: "Spring Security: JWT", guide: "<p>Implement Stateless Auth. Generate Tokens on login.</p>", summary: "Advanced Backend security." },
                    { day: 17, cat: 'new', title: "React Context & Auth", guide: "<p>Store the JWT in React Context. Protect routes.</p>", summary: "Frontend State Management." },
                    { day: 18, cat: 'cv', title: "Refactoring Practice", guide: "<p>Take a messy method in your project and refactor it. Document 'Before vs After' to prep for 'Reduced Tech Debt' questions.</p>", summary: "Simulate your Refactoring experience." },
                    { day: 19, cat: 'cv', title: "IBM/Cloud Concepts", guide: "<p>Review IBM ACE concepts (ESB, Message Flows) even if not using them, to stay sharp for interviews.</p>", summary: "Legacy/Integration Revision." },
                    { day: 20, cat: 'new', title: "Project: Polish UI", guide: "<p>Use Tailwind to make it look pro. Add Loading spinners.</p>", summary: "Frontend Polish." },
                    { day: 21, cat: 'new', title: "System Design: Basics", guide: "<p>Load Balancers, Caching, Microservices vs Monolith.</p>", summary: "Architectural prep." },
                    { day: 22, cat: 'cv', title: "Java Collections Deep Dive", guide: "<p>HashMap internals, ArrayList vs LinkedList. Standard interview drill.</p>", summary: "Core Java Interview Prep." },
                    { day: 23, cat: 'new', title: "React Performance", guide: "<p>useMemo, useCallback. Preventing re-renders.</p>", summary: "Advanced React." },
                    { day: 24, cat: 'cv', title: "Behavioral: 'Tech Debt'", guide: "<p>Script your answer for: 'How did you reduce tech debt by 20%?'. Be specific.</p>", summary: "HR/Managerial Prep." },
                    { day: 25, cat: 'new', title: "Project: Docker", guide: "<p>Create a Dockerfile. Run your app in a container.</p>", summary: "Modern Deployment." },
                    { day: 26, cat: 'cv', title: "Behavioral: 'Internal Tool'", guide: "<p>Script answer for: 'Tell me about the internal tool you built'. Focus on Impact.</p>", summary: "HR/Managerial Prep." },
                    { day: 27, cat: 'new', title: "Mock Interview: Full Stack", guide: "<p>Self-test: Explain the flow from React Button click -> DB Query.</p>", summary: "Integration Interview." },
                    { day: 28, cat: 'cv', title: "Resume Final Polish", guide: "<p>Add 'React' and 'SmartBench Project' to your CV.</p>", summary: "CV Update." },
                    { day: 29, cat: 'new', title: "Apply & Network", guide: "<p>Apply to 5 jobs. Message recruiters.</p>", summary: "Job Hunt." },
                    { day: 30, cat: 'new', title: "Final Review", guide: "<p>Review your notes. Rest.</p>", summary: "Mental Prep." },
                    { day: 31, cat: 'new', title: "Launch Day", guide: "<p>You are ready.</p>", summary: "Go get hired." },
                ];
            },

            getTailoredQuestions: function() {
                return [
                    { id: 1, cat: 'cv_defense', q: "How exactly did you reduce technical debt by 20%?", a: "I identified legacy spaghetti code, refactored big methods into smaller services, and added JUnit tests to ensure safety." },
                    { id: 2, cat: 'cv_defense', q: "Explain the Hybrid Framework you built.", a: "It combined Data-Driven (Excel) and Keyword-Driven approaches using Selenium and Java, with POM for maintenance." },
                    { id: 3, cat: 'cv_defense', q: "What is Swagger/OpenAPI used for?", a: "It documents REST APIs. I used it to provide clear contracts to frontend developers." },
                    { id: 4, cat: 'java_core', q: "HashMap internal working?", a: "It uses Hashing to find bucket index. Uses LinkedList (or Tree after threshold) for collisions." },
                    { id: 5, cat: 'spring', q: "What is @SpringBootApplication?", a: "It bundles @Configuration, @EnableAutoConfiguration, and @ComponentScan." },
                    { id: 6, cat: 'react', q: "Difference between State and Props?", a: "Props are passed down (Read-Only). State is managed inside the component (Read-Write)." },
                    { id: 7, cat: 'spring', q: "How to handle Transactions in Spring?", a: "Using @Transactional annotation. It handles Commit/Rollback automatically." },
                ];
            }
        };

        window.app.init();
    
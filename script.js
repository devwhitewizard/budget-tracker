const STORAGE_KEY = "studentBudgetData_v1";
const defaultData = { transactions: [], budgets: [], goals: [] };
let data = loadData();
let expenseChart = null;

function loadData(){
  try { return {...defaultData, ...JSON.parse(localStorage.getItem(STORAGE_KEY) || "{}")}; }
  catch { return structuredClone(defaultData); }
}
function saveData(){ localStorage.setItem(STORAGE_KEY, JSON.stringify(data)); }
function money(value){ return "KSh " + Number(value || 0).toLocaleString("en-KE",{minimumFractionDigits:2,maximumFractionDigits:2}); }
function totals(){
  const income = data.transactions.filter(t=>t.type==="income").reduce((s,t)=>s+t.amount,0);
  const expenses = data.transactions.filter(t=>t.type==="expense").reduce((s,t)=>s+t.amount,0);
  return {income, expenses, balance:income-expenses};
}
function toast(message){
  const el=document.getElementById("toast"); el.textContent=message; el.classList.add("show");
  clearTimeout(toast.timer); toast.timer=setTimeout(()=>el.classList.remove("show"),2400);
}
function escapeHTML(value){ return String(value).replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c])); }

function showPage(page){
  document.querySelectorAll(".page").forEach(p=>p.classList.toggle("active",p.id===page));
  document.querySelectorAll(".nav-link").forEach(b=>b.classList.toggle("active",b.dataset.page===page));
  const titles={dashboard:"Dashboard",transactions:"Transactions",budget:"Budget planning",savings:"Savings goals",reports:"Reports"};
  document.getElementById("page-title").textContent=titles[page] || "Dashboard";
  renderAll();
}
document.querySelectorAll(".nav-link").forEach(b=>b.addEventListener("click",()=>showPage(b.dataset.page)));
document.querySelectorAll("[data-go]").forEach(b=>b.addEventListener("click",()=>showPage(b.dataset.go)));
document.getElementById("quick-add").addEventListener("click",()=>{showPage("transactions");document.getElementById("transaction-form").classList.remove("hidden");});
document.getElementById("show-transaction-form").addEventListener("click",()=>document.getElementById("transaction-form").classList.toggle("hidden"));
document.getElementById("cancel-transaction").addEventListener("click",()=>document.getElementById("transaction-form").classList.add("hidden"));
document.getElementById("date").value=new Date().toISOString().slice(0,10);

document.getElementById("transaction-form").addEventListener("submit",e=>{
  e.preventDefault();
  const amount=Number(document.getElementById("amount").value);
  if(!Number.isFinite(amount)||amount<=0){toast("Enter an amount greater than zero.");return;}
  data.transactions.unshift({
    id:crypto.randomUUID(), description:document.getElementById("description").value.trim(),
    amount, type:document.getElementById("type").value, category:document.getElementById("category").value,
    date:document.getElementById("date").value
  });
  saveData(); e.target.reset(); document.getElementById("date").value=new Date().toISOString().slice(0,10);
  e.target.classList.add("hidden"); renderAll(); toast("Transaction saved successfully.");
});

document.getElementById("transaction-search").addEventListener("input",renderTransactions);
document.getElementById("budget-form").addEventListener("submit",e=>{
  e.preventDefault(); const category=document.getElementById("budget-category").value;
  const limit=Number(document.getElementById("budget-limit").value);
  if(limit<=0){toast("Enter a valid budget amount.");return;}
  const existing=data.budgets.find(b=>b.category===category);
  if(existing) existing.limit=limit; else data.budgets.push({id:crypto.randomUUID(),category,limit});
  saveData();e.target.reset();renderAll();toast("Budget saved.");
});
document.getElementById("goal-form").addEventListener("submit",e=>{
  e.preventDefault();const target=Number(document.getElementById("goal-target").value);
  const saved=Number(document.getElementById("goal-saved").value||0);
  if(target<=0||saved<0){toast("Enter valid savings amounts.");return;}
  data.goals.push({id:crypto.randomUUID(),name:document.getElementById("goal-name").value.trim(),target,saved});
  saveData();e.target.reset();document.getElementById("goal-saved").value=0;renderAll();toast("Savings goal added.");
});
document.getElementById("export-csv").addEventListener("click",()=>{
  if(!data.transactions.length){toast("There are no transactions to export.");return;}
  const rows=[["Description","Category","Date","Type","Amount"],...data.transactions.map(t=>[t.description,t.category,t.date,t.type,t.amount])];
  const csv=rows.map(r=>r.map(v=>`"${String(v).replace(/"/g,'""')}"`).join(",")).join("\n");
  const blob=new Blob([csv],{type:"text/csv;charset=utf-8;"});const url=URL.createObjectURL(blob);
  const a=document.createElement("a");a.href=url;a.download="student-budget-transactions.csv";a.click();URL.revokeObjectURL(url);
});
document.getElementById("print-report").addEventListener("click",()=>window.print());

function renderAll(){
  const t=totals();
  document.getElementById("total-income").textContent=money(t.income);
  document.getElementById("total-expenses").textContent=money(t.expenses);
  document.getElementById("balance").textContent=money(t.balance);
  document.getElementById("goal-total").textContent=money(data.goals.reduce((s,g)=>s+g.target,0));
  document.getElementById("report-income").textContent=money(t.income);
  document.getElementById("report-expenses").textContent=money(t.expenses);
  document.getElementById("report-balance").textContent=money(t.balance);
  document.getElementById("report-count").textContent=data.transactions.length;
  document.getElementById("report-summary").textContent=`You have recorded ${data.transactions.length} transaction(s), received ${money(t.income)} and spent ${money(t.expenses)}. Your current recorded balance is ${money(t.balance)}.`;
  renderTransactions();renderRecent();renderBudgets();renderGoals();renderChart();
}
function transactionRows(list,withAction){
  if(!list.length)return `<tr><td colspan="${withAction?6:5}" class="empty-row">No transactions recorded yet.</td></tr>`;
  return list.map(t=>`<tr><td>${escapeHTML(t.description)}</td><td>${escapeHTML(t.category)}</td><td>${escapeHTML(t.date)}</td><td><span class="type-pill ${t.type}">${t.type==="income"?"Income":"Expense"}</span></td><td class="${t.type==="income"?"amount-income":"amount-expense"}">${t.type==="income"?"+":"−"} ${money(t.amount)}</td>${withAction?`<td><button class="delete" data-delete-transaction="${t.id}">Delete</button></td>`:""}</tr>`).join("");
}
function renderTransactions(){
  const q=(document.getElementById("transaction-search")?.value||"").toLowerCase();
  const filtered=data.transactions.filter(t=>[t.description,t.category,t.type,t.date].join(" ").toLowerCase().includes(q));
  document.getElementById("transactions-table").innerHTML=transactionRows(filtered,true);
  document.getElementById("recent-table").innerHTML=transactionRows(data.transactions.slice(0,5),false);
  document.querySelectorAll("[data-delete-transaction]").forEach(btn=>btn.addEventListener("click",()=>{
    data.transactions=data.transactions.filter(t=>t.id!==btn.dataset.deleteTransaction);saveData();renderAll();toast("Transaction deleted.");
  }));
}
function spentFor(category){return data.transactions.filter(t=>t.type==="expense"&&t.category===category).reduce((s,t)=>s+t.amount,0);}
function progressHTML(used,limit){
  const percent=limit>0?Math.min(100,used/limit*100):0;
  return `<div class="track"><div class="fill" style="width:${percent}%"></div></div>`;
}
function renderBudgets(){
  const target=document.getElementById("budget-list"),dash=document.getElementById("dashboard-budgets");
  if(!data.budgets.length){target.innerHTML='<article class="panel empty-row">No budgets yet. Add a category budget above.</article>';dash.innerHTML='<p class="empty-row">No budgets created yet.</p>';return;}
  target.innerHTML=data.budgets.map(b=>{const used=spentFor(b.category),over=used>b.limit;return `<article class="budget-card"><h3>${escapeHTML(b.category)}</h3><p>${money(used)} spent of ${money(b.limit)}</p><div class="progress-meta"><span>${Math.round(used/b.limit*100)}% used</span><span>${over?"Over budget":money(Math.max(0,b.limit-used))+" remaining"}</span></div>${progressHTML(used,b.limit)}<button class="delete" data-delete-budget="${b.id}">Remove budget</button></article>`;}).join("");
  dash.innerHTML=data.budgets.slice(0,4).map(b=>{const used=spentFor(b.category);return `<div class="progress-row"><div class="progress-meta"><strong>${escapeHTML(b.category)}</strong><span>${money(used)} / ${money(b.limit)}</span></div>${progressHTML(used,b.limit)}</div>`;}).join("");
  document.querySelectorAll("[data-delete-budget]").forEach(btn=>btn.addEventListener("click",()=>{data.budgets=data.budgets.filter(b=>b.id!==btn.dataset.deleteBudget);saveData();renderAll();toast("Budget removed.");}));
}
function renderGoals(){
  const target=document.getElementById("goals-list");
  if(!data.goals.length){target.innerHTML='<article class="panel empty-row">No savings goals yet. Create your first goal above.</article>';return;}
  target.innerHTML=data.goals.map(g=>{const pct=Math.min(100,g.saved/g.target*100);return `<article class="budget-card"><h3>${escapeHTML(g.name)}</h3><p>${money(g.saved)} saved towards ${money(g.target)}</p><div class="progress-meta"><span>${Math.round(pct)}% complete</span><span>${money(Math.max(0,g.target-g.saved))} to go</span></div>${progressHTML(g.saved,g.target)}<button class="delete" data-delete-goal="${g.id}">Remove goal</button></article>`;}).join("");
  document.querySelectorAll("[data-delete-goal]").forEach(btn=>btn.addEventListener("click",()=>{data.goals=data.goals.filter(g=>g.id!==btn.dataset.deleteGoal);saveData();renderAll();toast("Savings goal removed.");}));
}
function renderChart(){
  const expenses=data.transactions.filter(t=>t.type==="expense");
  const grouped={};expenses.forEach(t=>grouped[t.category]=(grouped[t.category]||0)+t.amount);
  const labels=Object.keys(grouped),values=Object.values(grouped);
  document.getElementById("empty-chart").style.display=labels.length?"none":"block";
  const canvas=document.getElementById("expenseChart");
  if(expenseChart)expenseChart.destroy();
  if(!labels.length)return;
  expenseChart=new Chart(canvas,{type:"doughnut",data:{labels,datasets:[{data:values,borderWidth:2,borderColor:"#fff"}]},options:{responsive:true,maintainAspectRatio:false,plugins:{legend:{position:"bottom",labels:{boxWidth:10,font:{size:10}}}}}});
}
renderAll();

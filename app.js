// Isi konfigurasi ini setelah membuat project Supabase baru.
const SUPABASE_URL = "https://bjyhnkrlgsbkggizkkgy.supabase.co";
const SUPABASE_ANON_KEY = "sb_publishable_ELsUCnG-nCBEfcBtTIdTmw_7JotSLfD";

const MONTHLY_INCOME = 2513300;

// Rancangan anggaran: 50% kebutuhan, 10% fleksibel, 15% kewajiban,
// 20% tabungan/dana darurat, dan 5% cadangan.
const DEFAULT_BUDGETS = [
  {
    name:"Kebutuhan hidup", amount:1256650, percentage:50,
    description:["Makan dan minum serta belanja bahan makanan.","Bensin, transportasi umum, dan ongkos perjalanan rutin.","Pulsa, paket data, dan internet.","Tempat tinggal, listrik, air, dan utilitas (jika ada).","Obat, pemeriksaan kesehatan, dan kebutuhan rumah tangga pokok."]
  },
  {
    name:"Keinginan dan fleksibel", amount:251330, percentage:10,
    description:["Jajan, kopi, camilan, dan makan di luar kebutuhan rutin.","Hiburan, langganan aplikasi, dan rekreasi.","Belanja pribadi nonpokok, hobi, dan aksesori.","Hadiah serta kegiatan sosial yang tidak wajib.","Tidak harus dihabiskan; sisa dana dapat dialihkan ke tabungan."]
  },
  {
    name:"Kewajiban", amount:376995, percentage:15,
    description:["Pembayaran utang, cicilan, dan angsuran.","Kewajiban kepada keluarga atau pihak lain yang telah disepakati.","Pembayaran minimum yang memiliki tanggal jatuh tempo.","Pelunasan kewajiban fleksibel secara bertahap sesuai kemampuan.","Utamakan kewajiban wajib; jangan mengambil dana darurat untuk pembayaran tambahan."]
  },
  {
    name:"Tabungan dan dana darurat", amount:502660, percentage:20,
    description:["Dana darurat: 12% pendapatan atau Rp301.596 per bulan.","Tabungan tujuan: 8% pendapatan atau Rp201.064 per bulan.","Persiapan pernikahan dan tujuan keuangan jangka menengah.","Tabungan untuk kebutuhan besar yang direncanakan.","Dana darurat dipakai untuk keadaan mendesak, bukan belanja rutin."]
  },
  {
    name:"Cadangan", amount:125665, percentage:5,
    description:["Administrasi bank dan biaya transaksi.","Parkir dan pengeluaran kecil yang tidak rutin.","Servis atau perbaikan kendaraan dan barang.","Obat atau kebutuhan mendadak berskala kecil.","Pengeluaran tak terduga yang belum tercakup kategori lain.","Jika tidak terpakai, akumulasikan untuk bulan berikutnya."]
  }
];

const EXPENSE_CATEGORIES = DEFAULT_BUDGETS.map(item=>item.name);
const INCOME_CATEGORIES = ["Gaji","Pendapatan tambahan","Pengembalian dana","Pemasukan lainnya"];
const $ = id => document.getElementById(id);
const rupiah = n => new Intl.NumberFormat("id-ID",{style:"currency",currency:"IDR",maximumFractionDigits:0}).format(Number(n)||0);
const cloneDefaultBudgets = () => DEFAULT_BUDGETS.map(item=>({...item}));

let supabaseClient = null, mode = "login", transactions = [], budgets = cloneDefaultBudgets();
let channel = null;
let debtAccount = null;
let debtPayments = [];

function setStatus(text,online=false){
  $("connectionStatus").textContent=text;
  $("connectionStatus").classList.toggle("online",online);
}

function showAuth(){
  $("authView").classList.remove("hidden");
  $("dashboardView").classList.add("hidden");
  $("logoutBtn").classList.add("hidden");
}

function showDashboard(user){
  $("authView").classList.add("hidden");
  $("dashboardView").classList.remove("hidden");
  $("logoutBtn").classList.remove("hidden");
  $("welcomeEmail").textContent=user.email||"Akun Anda";
}

function updateCategoryOptions(){
  const list=$("type").value==="income"?INCOME_CATEGORIES:EXPENSE_CATEGORIES;
  $("category").innerHTML=list.map(x=>`<option value="${escapeHtml(x)}">${escapeHtml(x)}</option>`).join("");
}

function escapeHtml(value){
  return String(value).replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
}

function selectedMonth(){
  return $("monthPicker").value||new Date().toISOString().slice(0,7);
}

function switchPage(page){
  const target = document.querySelector(`#dashboardView [data-page="${page}"]`);
  if(!target) return;

  document.querySelectorAll("#dashboardView [data-page]").forEach(section=>{
    section.classList.toggle("hidden",section.dataset.page!==page);
  });

  const contentGrid=document.querySelector("#dashboardView .content-grid");

  if(contentGrid){
    contentGrid.classList.toggle("hidden",page==="dashboard"||page==="debt");
    contentGrid.classList.add("single-page");
  }

  document.querySelectorAll(".nav-item").forEach(button=>{
    const active=button.dataset.navPage===page;
    button.classList.toggle("active",active);
    button.setAttribute("aria-current",active?"page":"false");
  });

  window.scrollTo({top:0,behavior:"smooth"});
}

function monthTransactions(){
  return transactions.filter(t=>String(t.transaction_date).slice(0,7)===selectedMonth());
}

async function loadTransactions(){
  if(!supabaseClient)return;
  const {data,error}=await supabaseClient.from("transactions")
    .select("*")
    .order("transaction_date",{ascending:false})
    .order("created_at",{ascending:false})
    .limit(250);

  if(error){
    console.error(error);
    $("transactionMessage").textContent="Gagal memuat transaksi: "+error.message;
    return;
  }

  transactions=data||[];
  render();
}

async function loadBudgets(){
  if(!supabaseClient)return;
  const {data,error}=await supabaseClient.from("monthly_budgets")
    .select("*")
    .eq("month",selectedMonth())
    .maybeSingle();

  if(error){
    console.error(error);
    return;
  }

  if(data&&Array.isArray(data.items)){
    const savedItems=data.items;
    const newNames=DEFAULT_BUDGETS.map(item=>item.name);
    const hasNewStructure=newNames.every(name=>savedItems.some(item=>item.name===name));
    // Migrasi otomatis dari struktur kategori lama ke lima alokasi utama.
    budgets=hasNewStructure
      ?DEFAULT_BUDGETS.map(def=>({...def,...(savedItems.find(item=>item.name===def.name)||{}) ,description:def.description,percentage:def.percentage}))
      :cloneDefaultBudgets();
  }else budgets=cloneDefaultBudgets();

  renderBudgets();
}

function render(){
  const list=monthTransactions();
  const income=list.filter(t=>t.type==="income").reduce((s,t)=>s+Number(t.amount||0),0);
  const expense=list.filter(t=>t.type==="expense").reduce((s,t)=>s+Number(t.amount||0),0);

  $("incomeTotal").textContent=rupiah(income);
  $("expenseTotal").textContent=rupiah(expense);
  $("balanceTotal").textContent=rupiah(income-expense);
  $("budgetTotal").textContent=rupiah(budgets.reduce((s,b)=>s+Number(b.amount||0),0));

  const rows=[...list].sort((a,b)=>new Date(b.transaction_date)-new Date(a.transaction_date));

  $("transactionRows").innerHTML=rows.length?rows.map(t=>`
    <tr>
      <td>${new Date(t.transaction_date+"T00:00:00").toLocaleDateString("id-ID",{day:"2-digit",month:"short",year:"numeric"})}</td>
      <td>${t.type==="income"?"Pemasukan":"Pengeluaran"}</td>
      <td>${escapeHtml(t.category)}</td>
      <td>${escapeHtml(t.note||"—")}</td>
      <td class="align-right ${t.type==="income"?"amount-income":"amount-expense"}">${t.type==="income"?"+":"−"} ${rupiah(t.amount)}</td>
      <td><button class="delete-btn" data-delete="${t.id}" aria-label="Hapus transaksi">Hapus</button></td>
    </tr>`).join(""):`<tr><td colspan="6" class="empty">Belum ada transaksi pada periode ini.</td></tr>`;

  renderBudgets();
  renderDashboardInsights(list);
}

function renderDashboardInsights(monthList){
  const expenseByCategory = {};
  monthList.filter(t=>t.type==="expense").forEach(t=>{
    const category=String(t.category||"Lainnya");
    expenseByCategory[category]=(expenseByCategory[category]||0)+Number(t.amount||0);
  });

  const palette=["#315b91","#27a18a","#e5a34b","#8b78bd","#d16b75","#5d91a8","#8a9a5b","#9a7b62","#607d9b","#c18b45","#7b8794","#b06b9c"];
  const totalBudget=budgets.reduce((sum,item)=>sum+Number(item.amount||0),0);
  let cumulative=0;
  const segments=budgets.filter(item=>Number(item.amount||0)>0).map((item,index)=>{
    const amount=Number(item.amount||0);
    const start=totalBudget?cumulative/totalBudget*100:0;
    cumulative+=amount;
    const end=totalBudget?cumulative/totalBudget*100:0;
    return `${palette[index%palette.length]} ${start}% ${end}%`;
  });
  const donut=$("allocationDonut");
  const legend=$("allocationLegend");
  const center=$("allocationCenter");
  if(donut&&legend&&center){
    donut.style.background=totalBudget?`conic-gradient(${segments.join(",")})`:"conic-gradient(#e7eaf0 0% 100%)";
    center.textContent=rupiah(totalBudget);
    legend.innerHTML=budgets.map((item,index)=>{
      const amount=Number(item.amount||0);
      const share=totalBudget?amount/totalBudget*100:0;
      return `<div class="chart-legend-item">
        <span class="chart-legend-dot" style="background:${palette[index%palette.length]}"></span>
        <span class="chart-legend-name">${escapeHtml(item.name)}</span>
        <strong>${rupiah(amount)}</strong>
        <small>${share.toLocaleString("id-ID",{maximumFractionDigits:1})}%</small>
      </div>`;
    }).join("");
  }

  const warningBox=$("budgetAlerts");
  if(warningBox){
    const alerts=budgets.map(item=>{
      const limit=Number(item.amount||0);
      const actual=Number(expenseByCategory[item.name]||0);
      if(limit<=0||actual<limit*0.8)return null;
      const percent=actual/limit*100;
      const exceeded=actual>=limit;
      return {name:item.name,limit,actual,percent,exceeded,difference:Math.abs(actual-limit)};
    }).filter(Boolean).sort((a,b)=>b.percent-a.percent);

    if(!alerts.length){
      warningBox.innerHTML=`<div class="alert-empty"><span class="alert-icon">✓</span><span>Semua kategori masih dalam batas aman.</span></div>`;
    }else{
      warningBox.innerHTML=alerts.map(item=>`
        <div class="budget-alert ${item.exceeded?"is-exceeded":"is-warning"}">
          <span class="alert-icon">${item.exceeded?"!":"△"}</span>
          <div class="alert-content">
            <strong>${escapeHtml(item.name)} — ${item.exceeded?"Anggaran terlampaui":"Hampir mencapai batas"}</strong>
            <span>Realisasi ${rupiah(item.actual)} dari ${rupiah(item.limit)} (${item.percent.toLocaleString("id-ID",{maximumFractionDigits:1})}%).</span>
            ${item.exceeded?`<small>Melebihi anggaran ${rupiah(item.difference)}.</small>`:`<small>Sisa anggaran ${rupiah(item.difference)}.</small>`}
          </div>
        </div>`).join("");
    }
  }
}
function renderBudgets(){
  const total=budgets.reduce((sum,item)=>sum+Number(item.amount||0),0);

  const getBudget=name=>Number(budgets.find(item=>item.name===name)?.amount||0);
  const saving=getBudget("Tabungan dan dana darurat");
  const debt=getBudget("Kewajiban");
  const remaining=MONTHLY_INCOME-total;

  const percent=value=>(value/MONTHLY_INCOME*100).toLocaleString("id-ID",{
    minimumFractionDigits:2,
    maximumFractionDigits:2
  })+"%";

  $("budgetSum").textContent=rupiah(total);
  $("budgetTotal").textContent=rupiah(total);
  $("incomeBudget").textContent=rupiah(MONTHLY_INCOME);
  $("allocatedBudget").textContent=rupiah(total);
  $("remainingBudget").textContent=rupiah(remaining);
  $("savingRatio").textContent=percent(saving);
  $("debtRatio").textContent=percent(debt);

  const health=$("budgetHealth");

  if(remaining<0){
    health.textContent="Anggaran melebihi pendapatan sebesar "+rupiah(Math.abs(remaining));
    health.style.color="var(--red)";
  }else if(remaining>0){
    health.textContent="Masih ada "+rupiah(remaining)+" yang belum dialokasikan.";
    health.style.color="var(--green)";
  }else{
    health.textContent="Anggaran seimbang: seluruh pendapatan telah dialokasikan.";
    health.style.color="var(--green)";
  }

  $("budgetList").innerHTML=budgets.map(item=>{
    const amount=Number(item.amount||0);
    const share=total?amount/total*100:0;

    return `
      <article class="budget-item">
        <div class="budget-item-heading">
          <span>${escapeHtml(item.name)}</span>
          <strong>${rupiah(amount)}<small>${percent(amount)}</small></strong>
        </div>
        <div class="budget-description">
          <span class="budget-description-title">Mencakup:</span>
          <ul>${(Array.isArray(item.description)?item.description:[item.description||"Alokasi sesuai kebutuhan dalam kelompok ini."]).map(note=>`<li>${escapeHtml(note)}</li>`).join("")}</ul>
        </div>
        <div class="budget-track">
          <i style="width:${total?Math.max(1,share):0}%"></i>
        </div>
      </article>`;
  }).join("");
}

async function loadDebt(){
  if(!supabaseClient)return;

  const {data:{user}}=await supabaseClient.auth.getUser();
  if(!user)return;

  const {data,error}=await supabaseClient.from("debt_accounts")
    .select("*")
    .eq("user_id",user.id)
    .order("created_at",{ascending:false})
    .limit(1)
    .maybeSingle();

  if(error){
    console.error("Gagal memuat kewajiban:",error);
    alert("Gagal memuat kewajiban: "+error.message);
    return;
  }

  debtAccount=data||null;

  if(debtAccount){
    $("debtName").value=debtAccount.name;
    $("debtAmount").value=Number(debtAccount.initial_amount);
    $("debtTarget").value=Number(debtAccount.monthly_target);
  }else{
    $("debtName").value="Kewajiban fleksibel";
    $("debtAmount").value="";
    $("debtTarget").value=350000;
  }

  const {data:payments,error:paymentError}=await supabaseClient.from("debt_payments")
    .select("*")
    .eq("user_id",user.id)
    .order("paid_at",{ascending:false})
    .order("created_at",{ascending:false});

  if(paymentError){
    console.error("Gagal memuat pembayaran:",paymentError);
    alert("Gagal memuat riwayat pembayaran: "+paymentError.message);
    return;
  }

  debtPayments=payments||[];
  renderDebt();
}

function renderDebt(){
  const initial=Number(debtAccount?.initial_amount||0);
  const paid=debtPayments.reduce((sum,item)=>sum+Number(item.amount||0),0);
  const remaining=Math.max(0,initial-paid);
  const progress=initial>0?Math.min(100,paid/initial*100):0;

  $("debtInitial").textContent=rupiah(initial);
  $("debtPaid").textContent=rupiah(paid);
  $("debtRemaining").textContent=rupiah(remaining);
  $("debtProgress").textContent=progress.toLocaleString("id-ID",{maximumFractionDigits:1})+"%";

  $("debtPaymentHistory").innerHTML=debtPayments.length?`
    <table>
      <thead>
        <tr>
          <th>Tanggal</th>
          <th>Keterangan</th>
          <th class="align-right">Nominal</th>
        </tr>
      </thead>
      <tbody>
        ${debtPayments.map(item=>`
          <tr>
            <td>${new Date(item.paid_at+"T00:00:00").toLocaleDateString("id-ID")}</td>
            <td>${escapeHtml(item.notes||"Pembayaran")}</td>
            <td class="align-right">${rupiah(item.amount)}</td>
          </tr>
        `).join("")}
      </tbody>
    </table>`:"<p>Belum ada riwayat pembayaran.</p>";
}

async function saveDebt(){
  const name=$("debtName").value.trim();
  const initial=Number($("debtAmount").value);
  const target=Number($("debtTarget").value);

  if(!name||!Number.isFinite(initial)||initial<=0){
    alert("Nama dan total kewajiban harus diisi dengan benar.");
    return;
  }

  if(!Number.isFinite(target)||target<0){
    alert("Target pembayaran bulanan tidak valid.");
    return;
  }

  const {data:{user}}=await supabaseClient.auth.getUser();
  if(!user)return;

  const payload={
    user_id:user.id,
    name,
    initial_amount:initial,
    monthly_target:target
  };

  let result;

  if(debtAccount){
    result=await supabaseClient.from("debt_accounts")
      .update(payload)
      .eq("id",debtAccount.id)
      .select()
      .single();
  }else{
    result=await supabaseClient.from("debt_accounts")
      .insert(payload)
      .select()
      .single();
  }

  if(result.error){
    alert("Gagal menyimpan kewajiban: "+result.error.message);
    return;
  }

  debtAccount=result.data;
  renderDebt();
  alert("Data kewajiban berhasil disimpan.");
}

async function addDebtPayment(){
  if(!debtAccount){
    alert("Simpan data kewajiban terlebih dahulu.");
    return;
  }

  const amount=Number($("debtPaymentAmount").value);
  const paidAt=$("debtPaymentDate").value;
  const notes=$("debtPaymentNotes").value.trim();

  if(!Number.isFinite(amount)||amount<=0||!paidAt){
    alert("Masukkan nominal dan tanggal pembayaran yang valid.");
    return;
  }

  const initial=Number(debtAccount.initial_amount);
  const paid=debtPayments.reduce((sum,item)=>sum+Number(item.amount||0),0);
  const remaining=Math.max(0,initial-paid);

  if(amount>remaining){
    alert("Pembayaran melebihi sisa kewajiban "+rupiah(remaining));
    return;
  }

  const {data:{user}}=await supabaseClient.auth.getUser();
  if(!user)return;

  const {error}=await supabaseClient.from("debt_payments").insert({
    debt_account_id:debtAccount.id,
    user_id:user.id,
    amount,
    paid_at:paidAt,
    notes
  });

  if(error){
    alert("Gagal menyimpan pembayaran: "+error.message);
    return;
  }

  $("debtPaymentAmount").value="";
  $("debtPaymentNotes").value="";

  await loadDebt();
  alert("Pembayaran berhasil dicatat.");
}

function openBudgetEditor(){
  $("budgetInputs").innerHTML=budgets.map((b,i)=>`
    <div class="budget-edit-item">
      <label for="budget-${i}">${escapeHtml(b.name)}</label>
      <input id="budget-${i}" data-budget-index="${i}" type="number" min="0" step="100" value="${Number(b.amount)}">
      <div class="budget-editor-notes">
        <strong>Catatan penggunaan:</strong>
        <ul>${(Array.isArray(b.description)?b.description:[b.description||""]).map(note=>`<li>${escapeHtml(note)}</li>`).join("")}</ul>
      </div>
    </div>`).join("");

  $("dialogBudgetSum").textContent=rupiah(budgets.reduce((s,b)=>s+Number(b.amount),0));
  $("budgetDialog").showModal();
}

async function saveBudgets(){
  const items=budgets.map((b,i)=>({...b,amount:Math.max(0,Number($(`budget-${i}`).value)||0)}));
  const total=items.reduce((s,b)=>s+b.amount,0);
  const {data:{user}}=await supabaseClient.auth.getUser();

  const {error}=await supabaseClient.from("monthly_budgets").upsert({
    user_id:user.id,
    month:selectedMonth(),
    items,
    total_amount:total
  },{onConflict:"user_id,month"});

  if(error){
    $("budgetMessage").textContent=error.message;
    return false;
  }

  budgets=items;
  renderBudgets();
  $("budgetDialog").close();
  return true;
}
async function handleAuth(event){
  event.preventDefault();
  $("authMessage").textContent="";

  const email=$("email").value.trim();
  const password=$("password").value;

  $("authSubmit").disabled=true;

  try{
    const result=mode==="signup"
      ?await supabaseClient.auth.signUp({email,password})
      :await supabaseClient.auth.signInWithPassword({email,password});

    if(result.error)throw result.error;

    if(mode==="signup"&&!result.data.session){
      $("authMessage").style.color="var(--green)";
      $("authMessage").textContent="Akun dibuat. Periksa email untuk konfirmasi, lalu masuk.";
      return;
    }

    if(result.data.user)await enterApp(result.data.user);
  }catch(e){
    $("authMessage").style.color="var(--red)";
    $("authMessage").textContent=e.message;
  }finally{
    $("authSubmit").disabled=false;
  }
}

async function enterApp(user){
  showDashboard(user);
  setStatus("Tersinkronisasi",true);

  const today=new Date().toISOString().slice(0,10);
  $("transactionDate").value=today;
  $("debtPaymentDate").value=today;

  await loadBudgets();
  await loadTransactions();
  await loadDebt();

  if(channel)await supabaseClient.removeChannel(channel);

  channel=supabaseClient.channel("user-transactions")
    .on("postgres_changes",{
      event:"*",
      schema:"public",
      table:"transactions",
      filter:`user_id=eq.${user.id}`
    },()=>loadTransactions())
    .subscribe();
}

async function addTransaction(e){
  e.preventDefault();
  $("transactionMessage").textContent="";

  const {data:{user}}=await supabaseClient.auth.getUser();

  const payload={
    user_id:user.id,
    type:$("type").value,
    amount:Number($("amount").value),
    category:$("category").value,
    note:$("note").value.trim(),
    transaction_date:$("transactionDate").value
  };

  const {error}=await supabaseClient.from("transactions").insert(payload);

  if(error){
    $("transactionMessage").textContent=error.message;
    return;
  }

  $("amount").value="";
  $("note").value="";
  $("transactionMessage").style.color="var(--green)";
  $("transactionMessage").textContent="Transaksi berhasil disimpan.";

  await loadTransactions();
}

async function deleteTransaction(id){
  if(!confirm("Hapus transaksi ini?"))return;

  const {error}=await supabaseClient.from("transactions").delete().eq("id",id);

  if(error){
    alert("Tidak dapat menghapus: "+error.message);
    return;
  }

  await loadTransactions();
}

async function init(){
  $("monthPicker").value=new Date().toISOString().slice(0,7);

  document.querySelectorAll(".nav-item").forEach(button=>{
    button.addEventListener("click",()=>{
      switchPage(button.dataset.navPage);
    });
  });

  switchPage("dashboard");

  $("type").addEventListener("change",updateCategoryOptions);
  updateCategoryOptions();

  document.querySelectorAll(".tab").forEach(btn=>btn.addEventListener("click",()=>{
    mode=btn.dataset.mode;

    document.querySelectorAll(".tab").forEach(x=>x.classList.toggle("active",x===btn));

    $("authSubmit").textContent=mode==="signup"?"Buat akun":"Masuk";
    $("password").autocomplete=mode==="signup"?"new-password":"current-password";
    $("authMessage").textContent="";
  }));

  $("authForm").addEventListener("submit",handleAuth);
  $("transactionForm").addEventListener("submit",addTransaction);
  $("editBudgetBtn").addEventListener("click",openBudgetEditor);

  $("saveDebtButton").addEventListener("click",saveDebt);
  $("addDebtPaymentButton").addEventListener("click",addDebtPayment);

  $("refreshBtn").addEventListener("click",async()=>{
    await loadBudgets();
    await loadTransactions();
    await loadDebt();
  });

  $("monthPicker").addEventListener("change",async()=>{
    await loadBudgets();
    await loadTransactions();
  });

  $("transactionRows").addEventListener("click",e=>{
    const id=e.target.dataset.delete;
    if(id)deleteTransaction(id);
  });

  $("budgetForm").addEventListener("submit",async e=>{
    if(e.submitter?.value==="save"){
      e.preventDefault();
      await saveBudgets();
    }
  });

  $("budgetInputs").addEventListener("input",()=>{
    const total=[...$("budgetInputs").querySelectorAll("input")]
      .reduce((s,x)=>s+(Number(x.value)||0),0);

    $("dialogBudgetSum").textContent=rupiah(total);
  });

  $("logoutBtn").addEventListener("click",async()=>{
    if(channel)await supabaseClient.removeChannel(channel);

    await supabaseClient.auth.signOut();

    transactions=[];
    debtAccount=null;
    debtPayments=[];

    showAuth();
    setStatus("Keluar");
  });

  if(!SUPABASE_URL.startsWith("https://")||SUPABASE_ANON_KEY.startsWith("ISI_")){
    setStatus("Menunggu konfigurasi");
    $("authMessage").textContent="Hubungkan aplikasi ke Supabase terlebih dahulu (lihat README).";
    return;
  }

  supabaseClient=window.supabase.createClient(SUPABASE_URL,SUPABASE_ANON_KEY);

  const {data:{session}}=await supabaseClient.auth.getSession();

  if(session)await enterApp(session.user);
  else{
    showAuth();
    setStatus("Siap masuk");
  }

  supabaseClient.auth.onAuthStateChange(async(event,session)=>{
    if(event==="SIGNED_IN"&&session)await enterApp(session.user);
  });
}

if("serviceWorker" in navigator&&location.protocol.startsWith("http")){
  window.addEventListener("load",()=>navigator.serviceWorker.register("./sw.js").catch(console.warn));
}

init();

// Run with tsx, playwright-core, chromium, python3 and pdftotext. Fictional data only.
const {chromium}=require("playwright-core");
const {buildReport,REPORT_META}=require("../src/lib/reportDefs.ts");
const {printHtml,toCsv}=require("../src/lib/report-files.ts");
const {execFileSync}=require("node:child_process");
const {mkdtempSync,writeFileSync}=require("node:fs");
const assert=require("node:assert/strict");
const root=mkdtempSync("/tmp/gigdock-reports-");
const payments=[
 {title:"Voiceover",gross:300,net:240,pay_date:"2026-01-01"},
 {title:"Design",gross:700,net:null,pay_date:"2026-01-02"},
 {title:"Refund",gross:-50,net:-40,pay_date:"2026-01-03"}
];
const docs=Array.from({length:501},(_,i)=>({display_name:i?"Voucher "+i:"=SUM(1,2)",document_type:"voucher",created_at:"2026-01-05"}));
(async()=>{
 const browser=await chromium.launch({executablePath:process.env.CHROMIUM_PATH||"/usr/bin/chromium",args:["--no-sandbox"]});
 try{
 const page=await browser.newPage();
 for(const [id,meta] of Object.entries(REPORT_META)){
  const {summary,columns,rows,note}=buildReport(id,{payments,gross_earned:1200},docs);
  const data={title:meta.title,periodLabel:"January 2026",summary,tables:[{columns,rows}],note};
  const path=root+"/"+id;
  writeFileSync(path+".csv",toCsv(data));
  await page.setContent(printHtml(data));
  await page.pdf({path:path+".pdf",format:"Letter"});
  const pdf=execFileSync("pdftotext",[path+".pdf","-"],{encoding:"utf8"}).replace(/\s+/g," ");
  const csv=JSON.parse(execFileSync("python3",["-c","import csv,json,sys;print(json.dumps(list(csv.reader(open(sys.argv[1])))))",path+".csv"]));
  assert.equal(csv[0][0],meta.title);
  assert(pdf.includes("January 2026"));
  for(const {value} of summary){
   assert(csv.some(r=>r.includes(value)),id+" csv "+value);
   assert(pdf.includes(value),id+" pdf "+value);
  }
  if(id==="documents"){
   assert(pdf.includes("Voucher 500"));
   assert(csv.some(r=>r[0]==="'=SUM(1,2)"));
   assert.equal(csv.filter(r=>r.length===4).length,502);
  }
  if(id==="payments"){
   assert.equal(summary[0].value,"$950.00");
   assert.equal(summary[2].value,"$200.00 (partial)");
   assert(pdf.includes("Refund"));
  }
  console.log(id,rows.length);
 }
 console.log(root);
 }finally{await browser.close()}
})().catch(e=>{console.error(e);process.exitCode=1});

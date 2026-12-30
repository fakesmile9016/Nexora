// Public resource pages use only curated copy. No company data is rendered here.
const pages={
  tutorials:['Tutorials','Your first sale',
    ['Open the sample CRM and choose New opportunity. Pick a customer or create one, then enter an expected value.',
     'Move the card to Proposal. Select Quote on the card, check the rates, add tax or discounts and save.',
     'Choose Create invoice. Record a payment and open View / PDF to check the remaining balance.'],
    [['Start the walkthrough','/explore#leads'],['Browse all apps','/explore#apps']]],
  docs:['Documentation','Workspace guide',
    ['The company head sets the shop name, address, GSTIN and payment terms under Company → Shop & PDF. These details appear on printouts.',
     'The owner creates staff logins under Company Admin → Staff ID. Each employee can use only their assigned apps. Customers do not sign in. Print their bills or share the PDF privately.',
     'For password recovery, select Forgot password on Company Sign-In or Staff Login. Enter the account email, the emailed code and a new password of at least 10 characters. Resetting ends all active sessions for that account.',
     'Use Apps to switch modules, / to focus search, and Reports → Outstanding to download a CSV of unpaid balances.'],
    [['Customer billing guide','/resources/customers'],['Try reports','/explore#reports'],['Company Sign-In','/login']]],
  forum:['Community Help','Questions from the community',
    ['Why did my changes reset? The preview is temporary. Sign up to save records to a business account.',
     'Where is the stock count? Open Inventory. Product sales and POS checkout reduce stock. Receiving a purchase increases it.',
     'Submit a question for review below. Your message goes to the platform administrator, not a public thread.'],[], 'Ask a question'],
  download:['Downloads & Installation','Nexora downloads',
    ['Preview a sample invoice with line items, discounts, tax and a partial payment.',
     'To install Nexora on a supported device, sign in and select Install app or Add to Home Screen in your browser menu. A server connection is still required.'],
    [['Download sample PDF','/sample-invoice.pdf'],['Get the logo','/resources/brand']]],
  github:['Developer Resources','Open-Source Components',
    ['View the Nexora repository, browse its source code and follow development on GitHub.',
     'Nexora uses node-postgres for PostgreSQL access and Nodemailer for email verification.'],
    [['Open Nexora ↗','https://github.com/fakesmile9016/Nexora'],['node-postgres ↗','https://github.com/brianc/node-postgres'],['Nodemailer ↗','https://github.com/nodemailer/nodemailer']]],
  runbot:['Interactive Demo','Test a workflow',
    ['Use a temporary business with sample leads, invoices and stock. Try a sale, check stock and inspect the report. Reload the page to reset it.'],
    [['Explore apps','/explore#apps'],['Test checkout','/explore#pos']]],
  translations:['Language & Translations','English and Hindi glossary',
    ['Quotation — कोटेशन / अनुमानित कीमत','Invoice — बिल / चालान','Outstanding — बकाया राशि','Due date — भुगतान की अंतिम तारीख','Follow-up — दोबारा संपर्क','Have a correction or need another language? Include the screen name and suggested wording.'],[],'Suggest a translation'],
  hosting:['Nexora Hosting','Plan your hosting',
    ['The local edition stores data on your computer in SQLite. A hosted setup uses a separate PostgreSQL database.',
     'For a hosting enquiry, include your region, team size and expected number of transactions. Never send passwords or connection strings.'],[],'Request hosting information'],
  support:['Support','Get help with Nexora',
    ['For a sign-in issue, check whether you are using Company Sign-In or Staff Login. For a missing invoice, confirm the company and customer first.',
     'Describe what you clicked and the error you saw. Remove passwords, OTPs and customer details.'],
    [['Read documentation','/resources/docs'],['Staff Login','/login?staff=1']],'Send support request'],
  upgrade:['Upgrade','Plan an upgrade',
    ['Before a version change, back up your database and verify a restore on a separate instance. Test sign-in, reports and invoice printing before switching users to the new release.'],[],'Ask about upgrading'],
  custom:['Custom Development','Adapt a workflow',
    ['Tell us which app needs a change, who will use it and what a successful result looks like. Use sample data instead of real customer records.'],[],'Submit a project brief'],
  education:['Education','Practise with a sample company',
    ['Exercise: record a partial payment, check the outstanding balance, then export the report. Repeat as a full payment. Notice which invoice disappears from Outstanding.'],
    [['Explore College','/explore#college'],['Sales tutorial','/resources/tutorials']]],
  accountant:['Request Accounting Help','Request an accountant introduction',
    ['Share your city, language and the kind of bookkeeping help you need. Do not attach tax returns or account credentials. Availability is not guaranteed.'],[],'Request an introduction'],
  partners:['Implementation Help','Get implementation help',
    ['Tell us where you operate and which modules you want to set up. A request is not a confirmed match or booking.'],[],'Request a partner'],
  apply:['Become a Partner','Partner enquiries',
    ['Introduce your business, service region and experience with CRM, billing or operations.'],[],'Register Your Interest'],
  company:['Our Company','About Nexora',
    ['Nexora connects sales, stock, customer service and billing in one workspace. Owners manage staff access. Staff share invoices directly with customers without requiring a customer login.',
     'Explore a sample business without sharing your own data.'],
    [['Explore Nexora','/explore'],['Contact Us','/resources/contact']]],
  brand:['Brand Assets','Nexora mark',
    ['Use the original vector mark when referring to Nexora. Keep its shape, colours and aspect ratio intact.'],
    [['Download SVG','/brand.svg'],['Download original PNG','/nexora-logo.png']]],
  contact:['Contact Us','Contact the Nexora team',
    ['For a question about a specific bill, contact the shop named on that bill. This inbox goes to the platform administrator.'],[],'Send message'],
  jobs:['Jobs','Working with Nexora',
    ['There are no openings listed here at present. If you would like to introduce yourself, share your role and a public portfolio link.'],[],'Send an introduction'],
  events:['Events','Events and workshops',
    ['No public sessions are scheduled here. Try a sample event in the preview or suggest a workshop topic.'],
    [['Try event management','/explore#events']],'Suggest a session'],
  podcast:['Podcast','Field notes · Getting paid',
    ['Episode 01 · Transcript','A quote is a promise about price, not a payment. Once a customer accepts it, turn it into an invoice. Set the payment deadline and record what actually arrives.',
     'When a payment comes in two parts, record both entries and send the updated PDF showing the balance and payment dates.'],
    [['Try the workflow','/explore#billing']]],
  blog:['Blog','Why sales and collections differ',
    ['A sale in March might be paid in April. Your invoiced total belongs to March, but the payment belongs to April. That is why the overview shows two bars for each period.',
     'Use the six-month view for the longer trend. Open Outstanding to see what is still unpaid today.'],
    [['See the dashboard','/explore'],['See outstanding bills','/explore#reports/dues']]],
  customers:['Customer billing','Sharing invoices',
    ['Customers do not need a login. Only owners and authorised staff use the business workspace.',
     'Open Invoicing, select View / PDF and choose Print / Save PDF. Share the document privately with the intended customer. After a payment, send the updated copy.',
     'For a missing bill, contact the issuing business. For Nexora support, submit a request and keep its reference number. In Nexora AI, choose Track complaint and enter that reference and the original email address.'],
    [['Company Sign-In','/login'],['Staff Login','/login?staff=1']]],
  terms:['Nexora · Version 1 · 28 December 2026','Terms & Conditions',
    ['<strong>1. Your account.</strong> Create a workspace only for yourself or a business you are authorised to represent. Keep your details accurate and your password and verification codes private. Report suspected misuse through Support.',
     '<strong>2. Staff access.</strong> Give each employee a separate login. Check permissions and the intended recipient before sharing a PDF. Remove staff access when it is no longer needed.',
     '<strong>3. Business records.</strong> Only enter information you have permission to use. You retain your rights to your records. Nexora processes them to provide the workspace. See the <a href="/resources/privacy">Privacy notice</a> for details.',
     '<strong>4. Sales and payments.</strong> Verify shop details, prices, taxes, stock and totals before issuing receipts or filing reports. Recording a payment in Nexora does not transfer funds or verify payment with a bank.',
     '<strong>5. Preview and backups.</strong> The public preview resets on refresh. Do not enter real customer data there. Keep independent copies of important records. Maintenance or outages may interrupt access.',
     '<strong>6. Acceptable use.</strong> Do not attempt to access other accounts without permission, disrupt the service, distribute harmful material or use the platform for fraud.',
     '<strong>7. Nexora AI.</strong> Chat text may be sent to an external model provider. Do not include passwords, payment details or confidential records. Check answers before acting on them.',
     '<strong>8. Updates and support.</strong> We will publish revisions here with a new version and date. Contact Support for account closure, data requests or questions. These terms do not limit rights that cannot be excluded by law.'],
    [['Privacy notice','/resources/privacy'],['Support','/resources/support']]],
  policies:['Service Policies','Privacy & service policies',
    ['<strong>Refunds and cancellations.</strong> This app records payments but does not process refunds or automatically charge subscriptions. For an invoice dispute, contact the issuing business. For service cancellation or billing enquiries, contact Nexora Support. No refund period is promised here.',
     '<strong>Cookies and storage.</strong> Sign-in uses session cookies. The browser stores your theme preference. Signing out ends the current session.',
     '<strong>Retention and deletion.</strong> Records remain in the configured database until removed. Ask the company owner or support to review a deletion request. Removing login access does not delete business records.',
     '<strong>Backup and recovery.</strong> The platform keeps up to 30 workspace snapshots per company. Restoring one replaces company records, not credentials. Separate encrypted database archives can include account records, password hashes and support messages, but not sessions. Off-site storage and retention depend on the deployment.',
     '<strong>AI usage.</strong> Avoid personal information and passwords. General AI, when connected, sends chat text to the configured provider. Review generated answers before using them.',
     '<strong>Responsible disclosure.</strong> Report security concerns privately through Support without sharing passwords, tokens or customer records.'],
    [['Support','/resources/support']]],
  legal:['Legal','Using this workspace',
    ['Use an account you are authorised to access. The preview uses illustrative records. Verify details before issuing real invoices or relying on reports.',
     'Third-party components have their own licence terms. Contact the platform administrator for the terms applicable to your deployment.'],
    [['Terms & Conditions','/resources/terms'],['Open-Source Components','/resources/github'],['Contact Us','/resources/contact']]],
  privacy:['Privacy','What gets shared',
    ['The workspace stores account details, business records and sessions on the configured server. Customers receive documents directly from the business. Preview edits reset on refresh.',
     'Resource forms store your name, email, topic and message in the platform administrator’s inbox. Contact the administrator about removal.',
     'Nexora AI sends your question and recent chat messages to the separate assistant service. If a model provider is configured, that provider may process the chat. Workspace records are not attached. Do not enter secrets or sensitive information.'],
    [['Contact Us','/resources/contact']]],
  security:['Security','Keeping access separate',
    ['Give each staff member their own login. Choose Viewer when editing is not required. Remove access in Company settings when someone leaves.',
     'Never share a password, OTP, private API key or customer document in chat or support messages. To report a concern, share a short description without sensitive details.'],[],'Report a concern']
};
export function acceptsEnquiry(key){
  return typeof key==='string'&&Object.hasOwn(pages,key)&&!!pages[key][4];
}
export function resourcePage(key){
  if(!Object.hasOwn(pages,key))return null;
  const [title,heading,copy,actions,form]=pages[key];
  return `<!doctype html><html lang="en"><meta charset="utf-8">
  <meta name="viewport" content="width=device-width,initial-scale=1">
  <title>${key==='terms'||key==='github'?heading:title} · Nexora</title>
  <link rel="icon" href="/icon-192.png"><link rel="stylesheet" href="/app.css">
  <style>
    body{background:linear-gradient(#f3f1ff,white 65%);min-height:100svh}
    header,main{width:min(90%,770px);margin:auto}
    header{display:flex;align-items:center;justify-content:space-between;padding:30px 0 52px}
    main{padding-bottom:115px}
    h1{font-size:clamp(32px,5vw,54px);margin:12px 0 26px}
    p{font-size:17px;line-height:1.7;color:#54526a}
    .label{color:var(--violet);font-weight:700}
    nav{display:flex;gap:10px;flex-wrap:wrap;margin:26px 0}
    form{display:grid;gap:16px;padding:24px;border:1px solid var(--line);border-radius:18px;background:white;box-shadow:var(--shadow);margin:30px 0}
    form h2{margin:0}output{color:var(--green);font-weight:600}
    .support-line{display:flex;flex-wrap:wrap;gap:12px 24px;padding:20px;border-radius:16px;background:white;border:1px solid var(--line)}
    .support-line strong{width:100%}
    .support-line a{overflow-wrap:anywhere;font-weight:600}
  </style>
  <header><a href="/home" class="brand"><img src="/brand.svg" alt="Nexora"></a><a href="/home#resources">← All resources</a></header>
  <main><span class="label">${title}</span><h1>${heading}</h1>
  ${key==='brand'?'<img src="/brand.svg" width="287" height="76" alt="Nexora logo">':''}
  ${key==='support'||key==='contact'?'<section class="support-line"><strong>Customer support · Email or call</strong><a href="mailto:Projectwork901646@gmail.com">Projectwork901646@gmail.com</a><a href="tel:+917520489909">+91 7520489909</a></section>':''}
  ${copy.map(text=>'<p>'+text+'</p>').join('')}
  <nav>${actions.map(([caption,url])=>`<a class="btn secondary" href="${url}" ${caption.startsWith('Download')?'download':''}>${caption}</a>`).join('')}</nav>
  ${form?`<form><h2>${form}</h2>
    <label>Name<input name="name" required maxlength="80" autocomplete="name"></label>
    <label>Email Address<input name="email" type="email" required maxlength="254" autocomplete="email"></label>
    <label>Message<textarea rows="4" name="message" required minlength="5" maxlength="2000"></textarea></label>
    <small>Only the platform administrator receives your enquiry. <a href="/resources/privacy">Privacy</a></small>
    <button>${form}</button><output role="status"></output>
  </form>
  <script>
  const form=document.querySelector('form'),out=form.querySelector('output');
  form.onsubmit=async event=>{
    event.preventDefault();const b=form.querySelector('button');b.disabled=true;out.textContent='Saving…';
    try{
      const response=await fetch('/enquiries',{method:'POST',headers:{'Content-Type':'application/json'},
        body:JSON.stringify({topic:'${key}',...Object.fromEntries(new FormData(form))})});
      const result=await response.json();
      if(!response.ok)throw Error(result.error);
      form.reset();out.textContent='Request received. Save your reference number: '+result.reference;
      const copy=document.createElement('button'),track=document.createElement('button');
      copy.type=track.type='button';copy.className=track.className='secondary';
      copy.textContent='Copy reference';track.textContent='Track with Nexora AI';
      copy.onclick=async()=>{
        try{await navigator.clipboard.writeText(result.reference);copy.textContent='Copied'}
        catch{copy.textContent='Select and copy the number above'}
      };
      track.onclick=()=>document.dispatchEvent(new CustomEvent('track-request',{detail:result.reference}));
      out.append(document.createElement('br'),copy,track);
    }catch(error){out.textContent=error.message}
    finally{b.disabled=false}
  };
  </script>`:''}
  </main><footer class="credits"><a href="/resources/terms" target="_blank" rel="noopener">Terms &amp; Conditions</a><a href="/resources/privacy" target="_blank" rel="noopener">Privacy</a><span>© 2026 Nexora by Scratchly. All rights reserved.</span><span>Powered by Scratchly</span></footer><script src="/chat.js" defer></script></html>`;
}

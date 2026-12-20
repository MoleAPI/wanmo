import { expect, test } from "bun:test";

test("explicit click, auth/offline gates, protocol switch, cancel/timeout races and native media cleanup", () => {
  const result = Bun.spawnSync(
    [
      process.execPath,
      "--no-env-file",
      "--eval",
      `
    import { mock } from "bun:test";
    import { strict as assert } from "node:assert";
    import React, { act, createContext, useContext } from "react";
    import { createRoot } from "react-dom/client";
    import { renderToStaticMarkup } from "react-dom/server";
    import { parseHTML } from "linkedom";
    const { window } = parseHTML("<html><body><div id='root'></div></body></html>");
    Object.assign(globalThis, { window, document: window.document, IS_REACT_ACT_ENVIRONMENT: true });
    const key = "synthetic-user-secret";
    let token = {isLoggedIn: false, needsToken: false, apiKey: null};
    let pending, lastSignal, calls = [], copied = [], created = [], revoked = [];
    let response = () => Response.json({ choices:[{message:{content:key}}], error: {[key]: [key]}, usage: {prompt_tokens:2,completion_tokens:3} });
    globalThis.fetch = (url, init) => { calls.push({url, init}); lastSignal=init.signal; return response(); };
    URL.createObjectURL = blob => { const url = 'blob:synthetic-' + created.length; created.push(url); return url; };
    URL.revokeObjectURL = url => revoked.push(url);
    const timeouts = [];
    const realSetTimeout = globalThis.setTimeout;
    globalThis.setTimeout = (fn, ms, ...args) => ms===30000 || ms===90000 ? (timeouts.push(fn), 123456) : realSetTimeout(fn,ms,...args);
    mock.module("next-intl", () => ({useTranslations: () => (key, values) => key + (values ? JSON.stringify(values) : '')}));
    mock.module("@/hooks/ui/use-api-key", () => ({useApiKey: () => token}));
    mock.module("@/i18n/navigation", () => ({Link: props => React.createElement('a',props)}));
    mock.module("@/components/ui/button", () => ({Button: ({size,variant,...props}) => React.createElement('button',props)}));
    mock.module("@/components/elements/code/copy-button", () => ({CopyButton: ({text,label}) => React.createElement('button',{onClick:()=>copied.push(text)},label)}));
    const Ctx = createContext(null);
    mock.module("@/components/ui/tabs", () => ({
      Tabs: ({children,value,onValueChange}) => React.createElement(Ctx.Provider,{value:{value,onValueChange}},children),
      TabsList: ({children}) => React.createElement('div',{role:'tablist'},children),
      TabsTrigger: ({children,value}) => { const ctx=useContext(Ctx); return React.createElement('button',{role:'tab',onClick:()=>ctx.onValueChange(value)},children); },
      TabsContent: ({children,value}) => useContext(Ctx).value===value ? children : null,
    }));
    const {CodeExamplesTabs} = await import('./src/components/pages/navbar/models/detail/tabs/code-examples-tabs');
    const {InlineApiTest} = await import('./src/components/pages/navbar/models/detail/tabs/inline-api-test');
    const model = {model_name:'synthetic', vendor:'synthetic',type:'text',tags:[],is_free:false,is_fixed_price:false,input_price:0,output_price:0,fixed_price:0,supported_endpoint_types:['openai','anthropic']};
    const tabs = [{id:'curl',label:'cURL',node:React.createElement('p',null,'existing snippet')},{id:'anthropic',label:'Anthropic',node:React.createElement('p',null,'existing snippet')}];
    const root = createRoot(document.getElementById('root'));
    const button = label => [...document.querySelectorAll('button')].find(b=>b.textContent===label);
    const render = async (offline=false) => act(async()=>root.render(React.createElement(CodeExamplesTabs,{tabs,model,offline})));
    const click = async label => { assert(button(label),label); await act(async()=>button(label).click()); };
    const safe = () => { assert(!document.body.innerHTML.includes(key)); assert(!document.body.innerHTML.includes('synthetic-new-secret')); };
    await render();
    assert(!button('TITLE')); assert(!document.querySelector('input')); assert.equal(calls.length,0);
    token={isLoggedIn:true,needsToken:true,apiKey:null}; await render();
    assert(button('TITLE').disabled); assert(!document.querySelector('input')); assert.equal(calls.length,0);
    token={isLoggedIn:true,needsToken:false,apiKey:key}; await render(true);
    assert(button('TITLE').disabled); assert(document.body.textContent.includes('OFFLINE'));
    await render(); await click('TITLE');
    assert(document.querySelector('input')); assert.equal(calls.length,0);
    assert(document.body.textContent.includes('PAID'));
    await click('RUN'); assert.equal(calls.length,1); safe();
    assert.equal(calls[0].init.redirect,'error'); assert.equal(calls[0].init.credentials,'omit');
    assert(document.body.textContent.includes('200 OK')); await click('COPY'); assert(!copied[0].includes(key));
    await click('Anthropic'); assert(!document.querySelector('input')); assert.equal(calls.length,1);
    await click('TITLE'); assert.equal(calls.length,1); await click('RUN');
    assert(calls.at(-1).url.endsWith('/v1/messages')); assert.equal(calls.at(-1).init.headers['x-api-key'],key);
    response=()=>new Promise(resolve=>pending=resolve);
    await click('RUN'); const cancelledSignal=lastSignal; await click('CANCEL');
    assert(cancelledSignal.aborted); assert(document.body.textContent.includes('CANCELLED'));
    await act(async()=>pending(Response.json({text:key}))); safe(); assert(!button('COPY'));
    await click('RUN'); const stale=pending; await click('cURL'); assert(lastSignal.aborted);
    await act(async()=>stale(Response.json({text:key}))); assert(!button('COPY'));
    await click('TITLE'); await click('RUN');
    await act(async()=>timeouts.at(-1)());
    assert(lastSignal.aborted);
    await act(async()=>pending(Promise.reject(new Error(key))));
    assert(document.body.textContent.includes('TIMEOUT')); safe();
    response=()=>{throw new Error(key)}; await click('RUN'); assert(document.body.textContent.includes('NETWORK')); safe();
    for (const status of [401,402,429,503]) {
      response=()=>Response.json({error:{[key]:key}},{status,statusText:key,headers:{'x-secret':key}});
      await click('RUN'); safe(); assert(document.body.textContent.includes(String(status))); await click('COPY'); assert(!copied.at(-1).includes(key));
    }
    response=()=>new Promise(resolve=>pending=resolve); await click('RUN'); const old=pending;
    token={...token,apiKey:'synthetic-new-secret'}; await render(); assert(lastSignal.aborted); assert(!button('COPY'));
    await act(async()=>old(Response.json({text:key}))); safe(); assert(!button('COPY'));
    response=()=>Response.json({content:[{text:key+' synthetic-new-secret'}]}); await click('RUN');
    safe();
    response=()=>new Promise(resolve=>pending=resolve); await click('RUN'); const offlinePending=pending;
    await render(true); assert(lastSignal.aborted); assert(!document.querySelector('input'));
    await act(async()=>offlinePending(Response.json({text:key+' synthetic-new-secret'}))); safe(); assert(!button('COPY'));
    const beforeOnline=calls.length; await render(); assert.equal(calls.length,beforeOnline);
    await click('TITLE'); assert(!document.querySelector('input'));
    const audioModel={...model,type:'audio',model_name:'tts-synthetic'};
    response=()=>new Response('synthetic-audio',{headers:{'content-type':'audio/mpeg'}});
    const audio = () => act(async()=>root.render(React.createElement(InlineApiTest,{model:audioModel,tab:'curl',apiKey:key})));
    await audio(); assert(!document.querySelector('audio')); await click('RUN');
    assert(document.querySelector('audio[controls]')); assert.equal(created.length,1);
    await click('RUN'); assert(revoked.includes(created[0])); assert.equal(created.length,2);
    await act(async()=>root.unmount()); assert(revoked.includes(created[1]));
    const root2=createRoot(document.getElementById('root'));
    response=()=>new Response('synthetic-audio',{headers:{'content-type':'audio/mpeg'}});
    await act(async()=>root2.render(React.createElement(InlineApiTest,{model:audioModel,tab:'curl',apiKey:key})));
    await click('RUN'); const third=created.at(-1);
    response=()=>new Promise(resolve=>pending=resolve); await click('RUN'); assert(revoked.includes(third));
    await click('CANCEL'); await act(async()=>pending(new Response('late-audio',{headers:{'content-type':'audio/mpeg'}}))); assert.equal(created.length,3);
    await act(async()=>root2.unmount());
    const root3=createRoot(document.getElementById('root'));
    await act(async()=>root3.render(React.createElement(InlineApiTest,{model:{...model,type:'audio',model_name:'whisper-synthetic'},tab:'curl',apiKey:key})));
    assert(document.querySelector('input[type=file]')); assert(button('RUN').disabled);
    const picker=document.querySelector('input[type=file]');
    Object.defineProperty(picker,'files',{value:[new File(['synthetic-audio'],'audio.wav',{type:'audio/wav'})]});
    await act(async()=>picker.dispatchEvent(new window.Event('change',{bubbles:true})));
    assert(!button('RUN').disabled);
    response=()=>Response.json({text:'Synthetic transcript'}); await click('RUN');
    assert(calls.at(-1).init.body instanceof FormData); assert(!calls.at(-1).init.headers['Content-Type']);
    assert(document.body.textContent.includes('Synthetic transcript')); await act(async()=>root3.unmount());
    const root4=createRoot(document.getElementById('root'));
    await act(async()=>root4.render(React.createElement(InlineApiTest,{model:{...model,type:'image'},tab:'curl',apiKey:key})));
    assert(document.body.textContent.includes('PAID')); assert(document.body.textContent.includes('IMAGE_NOTE'));
    response=()=>Response.json({data:[{b64_json:btoa('\\x89PNG\\r\\n\\x1a\\nsynthetic')}]});
    await click('RUN'); assert(document.querySelector('img')); assert.equal(document.querySelector('img').getAttribute('referrerPolicy'),'no-referrer');
    const imageUrl=created.at(-1);
    response=()=>Response.json({data:[{b64_json:btoa('<svg>unsafe</svg>')}]}); await click('RUN');
    assert(!document.querySelector('img')); assert(revoked.includes(imageUrl));
    for (const url of ['https://unknown.test/image.png','http://unknown.test/image.png','https://127.0.0.1/image.png']) {
      response=()=>Response.json({data:[{url}],error:{[key]:key}});
      const before=calls.length; await click('RUN');
      assert.equal(calls.length,before+1,'No secondary request for an untrusted image');
      assert(!document.querySelector('img')); assert(document.body.textContent.includes(url)); assert(!document.body.innerHTML.includes(key));
    }
    await act(async()=>root4.unmount());
    const root5=createRoot(document.getElementById('root'));
    const beforeVideo=calls.length;
    await act(async()=>root5.render(React.createElement(InlineApiTest,{model:{...model,type:'video'},tab:'curl',apiKey:key})));
    assert.equal(calls.length,beforeVideo); assert(document.body.textContent.includes('VIDEO_NOTE')); assert(document.querySelector('a[href="/create"]'));
    response=()=>Response.json({task_id:'synthetic-task',status:'queued'}); await click('RUN');
    assert.equal(calls.length,beforeVideo+1); assert(document.body.textContent.includes('synthetic-task'));
    await act(async()=>root5.unmount());
    const {env}=await import('@/lib/config/env');
    const originalApiUrl=env.apiUrl;
    const root6=createRoot(document.getElementById('root'));
    try {
      Object.assign(env,{apiUrl:'http://gateway.synthetic.test'});
      await act(async()=>root6.render(React.createElement(InlineApiTest,{model,tab:'curl',apiKey:key})));
      const before=calls.length; await click('RUN'); assert.equal(calls.length,before); assert(document.body.textContent.includes('INVALID'));
    } finally { Object.assign(env,{apiUrl:originalApiUrl}); await act(async()=>root6.unmount()); }
    mock.module('@/components/ui/status/status-i18n',()=>({useStatusBlocksLabels:()=>({requestStatus:{success:'OK',empty:'No data'},ariaStatusTracker:'Uptime',pickTime:'Select time',ariaDayStatus:n=>'Day '+n,formatDateTime:d=>d.toISOString()})}));
    mock.module('@/hooks/ui/use-media-query',()=>({useMediaQuery:()=>false}));
    const {StatusBar,StatusBarSkeleton,StatusTimePicker}=await import('./src/components/ui/status/status-bar');
    const html=renderToStaticMarkup(React.createElement(StatusBar,{data:[{day:'2026-01-01',bar:[{status:'success',height:100}],card:[],events:[]}],ariaLabel:()=> 'Localized timestamp'}));
    const skeleton=renderToStaticMarkup(React.createElement(StatusBarSkeleton));
    const points=['2026-01-01','2026-01-02'].map(day=>({day,bar:[],events:[],card:[{status:'success',value:day+' result'}]}));
    const selectedDay=points[1].day;
    const shared=renderToStaticMarkup(React.createElement(React.Fragment,null,
      React.createElement(StatusTimePicker,{data:points,value:selectedDay,onChange:()=>{}}),
      React.createElement(StatusBar,{data:points,selectedDay}),
      React.createElement(StatusBar,{data:points.slice(0,1),selectedDay})));
    assert.equal(shared.match(/<select /g)?.length,1);
    assert.equal(shared.match(/aria-current="time"/g)?.length,1);
    assert(shared.includes('2026-01-02 result') && !shared.includes('2026-01-01 result'));
    assert(shared.includes('No data'));
    const standalone=renderToStaticMarkup(React.createElement(StatusBar,{data:points}));
    assert(standalone.includes('aria-label="Select time"'));
    assert(html.includes('h-6')); assert(skeleton.includes('h-6')); assert(skeleton.includes('rounded-none'));
    assert(!html.includes('rounded-full')); assert(!html.includes('rounded-t-full')); assert(!html.includes('rounded-b-full'));
    assert(html.includes('gap-[2px] sm:gap-[3px]')); assert(html.includes('aria-label="Localized timestamp"'));
    assert(html.includes('role="toolbar"')); assert(html.includes('tabindex="0"'));
  `,
    ],
    { cwd: process.cwd(), env: process.env },
  );
  expect(result.stderr.toString()).toBe("");
  expect(result.exitCode).toBe(0);
});

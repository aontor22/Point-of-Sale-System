'use strict';
const test = require('node:test');
const a = require('node:assert/strict');
const {getGmailConfig, sendGmail}=require('../../src/utils/gmailTransport');
const env={GMAIL_API_MODE:'test-only',GMAIL_API_COMPANY_ID:'a',GMAIL_CLIENT_ID:'id',GMAIL_CLIENT_SECRET:'secret',GMAIL_REFRESH_TOKEN:'refresh',GMAIL_FROM_EMAIL:'sender@example.test'};
const config=getGmailConfig('a',true,env);
function harness({failToken=false,failSend=false}={}) {
 const calls=[], mails=[];
 const deps={compose:async m=>{mails.push(m);return Buffer.from('synthetic MIME');},fetcher:async(url,o)=>{calls.push([url,o]);return {ok:!(url.includes('/token')?failToken:failSend),status:403,json:async()=>url.includes('/token')?{access_token:'access'}:{id:'message'}};}};
 return {calls,mails,deps};
}
test('Gmail activation is opt-in, exact company-scoped and test-only by default',()=>{
 a.equal(getGmailConfig('a',true,{}),null);a.equal(getGmailConfig('b',true,env),null);a.equal(getGmailConfig(null,true,env),null);a.equal(getGmailConfig('a',false,env),null);a.deepEqual(getGmailConfig('a',false,{...env,GMAIL_API_MODE:'all'}),config);a.equal(getGmailConfig('a',true,{...env,GMAIL_API_MODE:'off'}),null);
 a.throws(()=>getGmailConfig('a',true,{...env,GMAIL_REFRESH_TOKEN:''}),/incomplete/);a.throws(()=>getGmailConfig('a',true,{...env,GMAIL_API_MODE:'wrong'}),/invalid/);
});
test('Gmail test uses fixed self-recipient and synthetic content, OAuth refresh and base64url MIME over HTTPS',async()=>{
 const h=harness();const r=await sendGmail({config,to:'untrusted@example.test',subject:'untrusted',text:'untrusted',isTest:true},h.deps);
 a.deepEqual(r,{sent:true,messageId:'message',accepted:['sender@example.test']});a.equal(h.mails[0].to,config.fromEmail);a.equal(h.mails[0].from.address,config.fromEmail);a.doesNotMatch(h.mails[0].text,/untrusted/);a.equal(h.calls[0][0],'https://oauth2.googleapis.com/token');a.equal(h.calls[0][1].body.get('grant_type'),'refresh_token');a.equal(h.calls[0][1].body.get('refresh_token'),'refresh');a.equal(h.calls[1][0],'https://gmail.googleapis.com/gmail/v1/users/me/messages/send');a.equal(h.calls[1][1].headers.Authorization,'Bearer access');a.equal(Buffer.from(JSON.parse(h.calls[1][1].body).raw,'base64url').toString(),'synthetic MIME');for(const [,o] of h.calls)a.equal(o.redirect,'error');
});
test('Normal Gmail delivery preserves recipient and message; rejects invalid recipients before network',async()=>{
 const h=harness();await sendGmail({config,to:'recipient@example.test',subject:'Invoice',text:'Body',html:'<p>Body</p>'},h.deps);a.equal(h.mails[0].to,'recipient@example.test');a.equal(h.mails[0].subject,'Invoice');a.equal(h.mails[0].html,'<p>Body</p>');const bad=harness();await a.rejects(sendGmail({config,to:'a@example.test\r\nBcc:b@example.test'},bad.deps),{statusCode:400});a.equal(bad.calls.length,0);
});
test('Provider failures are sanitized, fail closed and never retry or fall back automatically',async()=>{
 const h=harness({failToken:true});await a.rejects(sendGmail({config,isTest:true},h.deps),{message:'Gmail OAuth failed (HTTP 403)',statusCode:502});a.equal(h.calls.length,1);const s=harness({failSend:true});await a.rejects(sendGmail({config,isTest:true},s.deps),{message:'Gmail delivery failed (HTTP 403)',statusCode:502});a.equal(s.calls.length,2);
 await a.rejects(sendGmail({config,isTest:true},{...h.deps,fetcher:async()=>{throw Error('SECRET');}}),{message:'Gmail OAuth failed',statusCode:502});
});
test('Existing mailer dispatches only via company-scoped selection before SMTP validation',()=>{
 const s=require('node:fs').readFileSync(require.resolve('../../src/utils/mailer'),'utf8');a.match(s,/const gmail = getGmailConfig\(companyId, verifyFirst\);\s*if \(gmail\) return sendGmail/);a.match(s,/await createCompanyTransporter\(companyId\)/);a.match(s,/await transporter\.verify\(\)/);
});

import test from 'node:test';
import assert from 'node:assert/strict';
import {hasPermission,canAccessPath,canAccessSidebarItem} from '../../frontend/src/utils/permissions.js';
import {createRequire} from 'node:module';
const require=createRequire(import.meta.url);
const backend=require('../../backend/src/middleware/permission.middleware.js');
test('print modes match backend permissions and independent routes/sidebar',()=>{
 for(const key of ['products.view','products.create','products.import','products.print.barcode','products.print.qr','products.*','products.manage','*','pos.view']){
  const user={companyId:'a',permissions:[key],role:{companyId:'a',status:true,permissions:[{permission:{key}}]}};
  for(const mode of ['barcode','qr']){const perm='products.print.'+mode,path='/print/'+mode,allowed=backend.hasPermission(user,perm);assert.equal(hasPermission(perm,user),allowed);assert.equal(canAccessPath(path,user),allowed);assert.equal(canAccessSidebarItem({path},user),allowed);}
 }
});

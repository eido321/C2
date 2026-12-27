// The sheet suites exercise local-storage migration and offline editing in isolation.
// Serve only to the Playwright context, without a runtime guest flag in the app.
export async function mountSheet(page){
 await page.context().route('**/src/app/main.tsx*',async route=>{
   const response=await route.fetch();
   const body=(await response.text()).replace(/import App from (["'][^"']*App\.tsx[^"']*["']);/, 
     'import {Sheet} from $1; const App=()=>Sheet({session:{account:null}});');
   await route.fulfill({response,body});
 });
}
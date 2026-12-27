import express from 'express';
import {accounts} from './accounts.mjs';
const app=express();
app.disable('x-powered-by');
app.use('/api/account',accounts());
app.use(express.static('dist'));
app.listen(Number(process.env.PORT||3000),'127.0.0.1');

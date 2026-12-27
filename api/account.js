import express from 'express';
import {accounts} from '../server/accounts.mjs';

const app=express();
app.disable('x-powered-by');
app.use('/api/account',accounts());
export default app;

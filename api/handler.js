import app from '../backend/src/index.js';
export default function handler(req,res){
  // Vercel rewrites nested API paths to a single Node function.
  const url=new URL(req.url,'http://localhost');
  const path=url.searchParams.get('__nutriwise_path');
  url.searchParams.delete('__nutriwise_path');
  if(url.pathname==='/api/handler'){
    if(!path || /[?#\\\x00-\x1f]/.test(path) || path.split('/').some(p=>p==='..'||p==='.')) return res.status(404).json({error:'Unknown API route'});
    url.pathname='/api/'+path.replace(/^\/+/, '');
  }
  req.url=url.pathname+url.search;
  return app(req,res);
}

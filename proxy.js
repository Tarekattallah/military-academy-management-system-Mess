const net = require('net');
const server = net.createServer(c => {
  const proxy = net.createConnection(5173, '::1');
  c.pipe(proxy);
  proxy.pipe(c);
  proxy.on('error', err => console.log('Proxy error', err));
  c.on('error', err => console.log('Client error', err));
});
server.listen(5173, '127.0.0.1', () => {
  console.log('Proxy listening on 127.0.0.1:5173 -> [::1]:5173');
});

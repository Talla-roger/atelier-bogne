module.exports = (req, res) => { res.setHeader('Cache-Control', 'no-store'); res.status(403).send('Forbidden'); };

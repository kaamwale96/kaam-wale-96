export default (...roles) => (req, res, next) =>
  roles.includes(req.admin?.role)
    ? next()
    : res.status(403).json({ msg: "Ye kaam sirf Super Admin kar sakta hai" });

function authorize(role = 'admin') {
    return (req, res, next) => {
        if (!req.user) {
            return res.status(401).json({
                message: 'Please login first'
            });
        }

        if (req.user.role !== role) {
            return res.status(403).json({
                message: 'Access denied. Admin only'
            });
        }

        next();
    };
}

module.exports = authorize;

const express = require('express');
const router = express.Router();
const passport = require('passport');
const authController = require('../controllers/authController.js');
const isAuthenticatedUser = require('../middlewares/authMiddleware.js');

router.get("/login", authController.showLoginForm);
router.get('/dashboard', isAuthenticatedUser.isAuthenticatedUser, authController.showDashboard);
router.get('/logout', isAuthenticatedUser.isAuthenticatedUser, authController.logoutUser);
router.get('/recovery', authController.showRecoveryForm);
router.get('/verify/:token', authController.verifyEmail);
router.get('/reset/:token', authController.showResetForm);
router.get('/changepassword', isAuthenticatedUser.isAuthenticatedUser, authController.showChangePasswordForm);

router.post('/login', (req, res, next) => {
    passport.authenticate('local', (err, user, info) => {
        if (err) return next(err);
        if (!user) {
            req.flash('err_msg', 'invalid email or password, try again');
            return res.redirect('/auth/login');
        }
        if (!user.emailVerified) {
            req.flash('err_msg', 'Please verify your email before logging in.');
            return res.redirect('/auth/login');
        }
        return req.logIn(user, (loginErr) => {
            if (loginErr) return next(loginErr);
            req.flash('success_msg', 'welcome');
            return res.redirect('/auth/dashboard');
        });
    })(req, res, next);
});
router.post('/signup', authController.registerUser);
router.post('/verify/resend', authController.resendVerification);
router.post('/recovery', authController.sendRecoveryEmail);
router.post('/reset/:token', authController.resetPassword);
router.post('/changepassword', isAuthenticatedUser.isAuthenticatedUser, authController.changePassword);


module.exports = router
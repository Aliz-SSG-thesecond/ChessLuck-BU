const Joi = require("joi");

const username = Joi.string().trim().min(5).max(33).pattern(/^\S+$/).required();
const password = Joi.string().min(8).max(128).required();
const email = Joi.string().trim().email().required();

const signupSchema = Joi.object({
  username,
  email,
  password,
  _csrf: Joi.string().required(),
});

const loginSchema = Joi.object({
  username: Joi.string().trim().min(1).max(33).required(),
  password: Joi.string().min(1).max(128).required(),
  _csrf: Joi.string().required(),
});

const recoverySchema = Joi.object({
  email,
  _csrf: Joi.string().required(),
});

const resetSchema = Joi.object({
  password,
  confirmPassword: Joi.string().valid(Joi.ref("password")).required(),
  _csrf: Joi.string().required(),
});

const changePasswordSchema = Joi.object({
  currentPassword: Joi.string().min(1).max(128).required(),
  newPassword: password,
  confirmPassword: Joi.string().valid(Joi.ref("newPassword")).required(),
  _csrf: Joi.string().required(),
});

const chatTextSchema = Joi.string().trim().min(1).max(500).required();

function firstError(schema, body) {
  const { error, value } = schema.validate(body, { abortEarly: true, stripUnknown: true });
  if (!error) return { value };
  return { error: error.details[0].message };
}

module.exports = {
  signupSchema,
  loginSchema,
  recoverySchema,
  resetSchema,
  changePasswordSchema,
  chatTextSchema,
  firstError,
};

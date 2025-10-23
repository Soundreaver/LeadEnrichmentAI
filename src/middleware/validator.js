const Joi = require('joi');
const { AppError } = require('./errorHandler');

const schemas = {
  companyQuery: Joi.object({
    query: Joi.string().required().min(2).max(200).messages({
      'string.empty': 'Query parameter is required',
      'string.min': 'Query must be at least 2 characters',
      'string.max': 'Query must be less than 200 characters',
      'any.required': 'Query parameter is required',
    }),
  }),

  websiteQuery: Joi.object({
    url: Joi.string().uri().required().messages({
      'string.empty': 'URL parameter is required',
      'string.uri': 'URL must be a valid URL',
      'any.required': 'URL parameter is required',
    }),
    depth: Joi.number().integer().min(1).max(3).default(2).messages({
      'number.base': 'Depth must be a number',
      'number.min': 'Depth must be at least 1',
      'number.max': 'Depth must be at most 3',
    }),
  }),

  personQuery: Joi.object({
    name: Joi.string().required().min(2).max(100).messages({
      'string.empty': 'Name parameter is required',
      'string.min': 'Name must be at least 2 characters',
      'string.max': 'Name must be less than 100 characters',
      'any.required': 'Name parameter is required',
    }),
    company: Joi.string().required().min(2).max(200).messages({
      'string.empty': 'Company parameter is required',
      'string.min': 'Company must be at least 2 characters',
      'string.max': 'Company must be less than 200 characters',
      'any.required': 'Company parameter is required',
    }),
  }),

  domainQuery: Joi.object({
    domain: Joi.string().required().min(2).max(200).messages({
      'string.empty': 'Domain parameter is required',
      'string.min': 'Domain must be at least 2 characters',
      'string.max': 'Domain must be less than 200 characters',
      'any.required': 'Domain parameter is required',
    }),
  }),

  bulkQuery: Joi.object({
    queries: Joi.array().items(Joi.string()).min(1).max(100).required().messages({
      'array.min': 'At least one query is required',
      'array.max': 'Maximum 100 queries allowed',
      'any.required': 'Queries array is required',
    }),
    type: Joi.string().valid('company', 'website', 'person').required().messages({
      'any.only': 'Type must be one of: company, website, person',
      'any.required': 'Type parameter is required',
    }),
  }),
};

function validate(schemaName) {
  return (req, res, next) => {
    const schema = schemas[schemaName];
    
    if (!schema) {
      return next(new AppError('Validation schema not found', 500, 'SCHEMA_NOT_FOUND'));
    }

    const data = req.method === 'GET' ? req.query : req.body;
    
    const { error, value } = schema.validate(data, {
      abortEarly: false,
      stripUnknown: true,
    });

    if (error) {
      const message = error.details.map(detail => detail.message).join(', ');
      return next(new AppError(message, 400, 'VALIDATION_ERROR'));
    }

    // Attach validated data
    if (req.method === 'GET') {
      req.query = value;
    } else {
      req.body = value;
    }

    next();
  };
}

module.exports = { validate, schemas };

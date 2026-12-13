import multer from 'multer';

export function notFoundHandler(req, res) {
  res.status(404).json({
    success: false,
    message: `Route ${req.method} ${req.originalUrl} not found.`,
  });
}

export function errorHandler(err, req, res, _next) {
  if (err instanceof multer.MulterError) {
    if (err.code === 'LIMIT_FILE_SIZE') {
      return res.status(413).json({
        success: false,
        message: 'Uploaded file exceeds the maximum allowed size limit.',
      });
    }
    return res.status(400).json({
      success: false,
      message: err.message || 'File upload error.',
    });
  }

  if (err?.type === 'entity.too.large') {
    return res.status(413).json({
      success: false,
      message: 'Request payload exceeds the maximum allowed size.',
    });
  }

  if (err instanceof SyntaxError && err.status === 400 && 'body' in err) {
    return res.status(400).json({
      success: false,
      message: 'Invalid JSON request body.',
    });
  }

  const statusCode = Number.isInteger(err?.statusCode) ? err.statusCode : 500;
  const message =
    statusCode >= 500
      ? err?.expose
        ? err.message
        : 'An unexpected internal error occurred while processing the scan.'
      : err?.message || 'Bad request.';

  if (statusCode >= 500 && !process.env.VITEST) {
    console.error(`[LeakLens Error] ${err?.message || 'Unknown error'}`);
  }

  return res.status(statusCode).json({
    success: false,
    message,
  });
}

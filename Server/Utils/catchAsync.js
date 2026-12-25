/**
 * Catch Async Utility
 * 
 * Wraps async route handlers to catch errors and pass them to error middleware.
 * Eliminates the need for try-catch in every controller method.
 * 
 * Usage:
 *   router.get('/', catchAsync(async (req, res) => {
 *       const data = await someAsyncOperation();
 *       res.json(data);
 *   }));
 */

export const catchAsync = (fn) => {
    return (req, res, next) => {
        fn(req, res, next).catch(next);
    };
};

export function notFound(req, res) {
  res.status(404).json({
    message: `Маршрут ${req.originalUrl} не найден`
  });
}

export function errorHandler(err, req, res, next) {
  console.error(err);

  if (err.code === 'LIMIT_FILE_SIZE') {
    return res.status(413).json({
      message: 'Размер изображения превышает допустимый лимит'
    });
  }

  if (err.name === 'MulterError') {
    return res.status(400).json({
      message: 'Не удалось обработать загруженный файл'
    });
  }
  if (err.name === 'ValidationError') return res.status(400).json({
    message: 'Ошибка проверки данных',
    details: err.message
  });
  if (err.code === 11000) return res.status(409).json({
    message: 'Такая запись уже существует'
  });
  if (err.name === 'CastError') return res.status(400).json({
    message: 'Некорректный идентификатор'
  });
  res.status(err.status || 500).json({
    message: err.message || 'Внутренняя ошибка сервера'
  });
}

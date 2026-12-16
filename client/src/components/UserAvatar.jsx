export default function UserAvatar({ user, size = 'small' }) {
  const name = user?.name || 'Пользователь';
  const initials = name.trim().charAt(0).toUpperCase() || 'П';

  return (
    <span className={`user-avatar user-avatar-${size}`} aria-label={`Фото профиля: ${name}`}>
      {user?.avatar ? (
        <img src={user.avatar} alt={`Фото профиля ${name}`} />
      ) : (
        <span>{initials}</span>
      )}
    </span>
  );
}

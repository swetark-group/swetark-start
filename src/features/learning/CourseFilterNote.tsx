import { Link } from 'react-router'

/** Shown when a page is limited to one course; the link goes back to all the person's courses. */
export function CourseFilterNote({ name, path }: { name: string; path: string }) {
  return (
    <p className="mb-4 text-sm" role="status">
      Showing only <strong>{name}</strong>.{' '}
      <Link className="underline" to={path}>
        Show all my courses
      </Link>
    </p>
  )
}

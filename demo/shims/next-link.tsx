'use client'

import type { AnchorHTMLAttributes, ReactNode } from 'react'
import { navigate } from './next-navigation'

/* next/link stand-in for the single-file demo. Keeps the same props the
   app already passes, converts href to a hash route. */

interface Props extends Omit<AnchorHTMLAttributes<HTMLAnchorElement>, 'href'> {
  href: string
  children: ReactNode
}

export default function Link({ href, children, onClick, ...rest }: Props) {
  return (
    <a
      href={`#${href}`}
      onClick={(e) => {
        onClick?.(e)
        if (e.defaultPrevented) return
        e.preventDefault()
        navigate(href)
      }}
      {...rest}
    >
      {children}
    </a>
  )
}

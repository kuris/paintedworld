import React, { useRef, useState } from 'react'

interface Props {
  onChange: (x: number, y: number) => void
}

export const VirtualJoystick: React.FC<Props> = ({ onChange }) => {
  const baseRef = useRef<HTMLDivElement>(null)
  const [knob, setKnob] = useState({ x: 0, y: 0 })
  const activeId = useRef<number | null>(null)
  const maxR = 34

  const updateFromPointer = (clientX: number, clientY: number) => {
    const el = baseRef.current
    if (!el) return
    const rect = el.getBoundingClientRect()
    const cx = rect.left + rect.width / 2
    const cy = rect.top + rect.height / 2
    let dx = clientX - cx
    let dy = clientY - cy
    const dist = Math.hypot(dx, dy)
    if (dist > maxR) {
      dx = (dx / dist) * maxR
      dy = (dy / dist) * maxR
    }
    setKnob({ x: dx, y: dy })
    onChange(dx / maxR, -dy / maxR)
  }

  return (
    <div
      ref={baseRef}
      className="joystick-base"
      aria-label="가상 조이스틱"
      onPointerDown={(e) => {
        e.stopPropagation()
        activeId.current = e.pointerId
        e.currentTarget.setPointerCapture(e.pointerId)
        updateFromPointer(e.clientX, e.clientY)
      }}
      onPointerMove={(e) => {
        if (activeId.current !== e.pointerId) return
        updateFromPointer(e.clientX, e.clientY)
      }}
      onPointerUp={(e) => {
        if (activeId.current !== e.pointerId) return
        activeId.current = null
        setKnob({ x: 0, y: 0 })
        onChange(0, 0)
      }}
      onPointerCancel={() => {
        activeId.current = null
        setKnob({ x: 0, y: 0 })
        onChange(0, 0)
      }}
    >
      <div
        className="joystick-knob"
        style={{ transform: `translate(${knob.x}px, ${knob.y}px)` }}
      />
    </div>
  )
}

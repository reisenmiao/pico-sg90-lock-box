"""Lead path in millimetres, from the black boot to the underside of the deck."""
import numpy as np


def profile(x, height):
    """Return Z and dZ/dX along two equal, tangent circular arcs."""
    fall = height - 2.4
    radius = (24**2 + fall**2) / (4 * fall)
    distance = np.clip(-np.asarray(x) - 41, 0, 24)
    run = np.minimum(distance, 24 - distance)
    rise = np.sqrt(radius**2 - run**2)
    sag = radius - rise
    return np.where(distance <= 12, height - sag, 2.4 + sag), run / rise


def bend(x, z, height, normals=None):
    """Reorient the imported tube sections in place, keeping their diameter."""
    moving = x > -75
    a, b = x[moving], z[moving]
    # Project onto the source cubic from X=-44 to -75. The tube radius is
    # small compared to the bend radius, so normal projection converges fast.
    u = a
    for _ in range(10):
        t = np.clip((-u - 44) / 31, 0, 1)
        old = 11 - 8.6*t*t*(3 - 2*t)
        slope = (6*8.6/31)*t*(1-t)
        u = a + (b - old)*slope
    center, tangent = profile(u, height)
    dz = (b - old) * np.sqrt((1 + slope*slope) / (1 + tangent*tangent))
    x[moving], z[moving] = u - dz*tangent, center + dz
    if normals is not None:
        # Rotate the shading normals by the same change in tangent angle.
        nx, nz = normals
        angle = np.arctan(tangent) - np.arctan(slope)
        c, s = np.cos(angle), np.sin(angle)
        nx[moving], nz[moving] = c*nx[moving] - s*nz[moving], s*nx[moving] + c*nz[moving]

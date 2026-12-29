"""Common print and web layouts in mm. Pins stand on their heads."""
def layout(tag):
    parts=[('Base-wall',0,0),('Lid-wall',21,0)]
    if tag in ('Long','Stopper'):
        parts.extend([('LowerHingeBracket',42,0),('LidHingeBracket1',42,17)])
    if tag in ('Short','Stopper'):
        y=36 if tag=='Stopper' else 0
        parts.extend([('UpperHingeBracket',42,y),('LidHingeBracket2',42,y+17)])
    if tag=='Stopper':
        parts.extend([('HingePinGuard',42,73),('Long-pin',43,105),('Short-pin',43,130)])
    else:
        parts.append((tag+'-pin',58,10))
    return parts

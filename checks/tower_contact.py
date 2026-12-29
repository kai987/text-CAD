"""Common native solid contact criterion for Tokyo Tower regression checks."""
from math import isfinite


def assert_tower_contact(case, one: str, two: str) -> None:
    """Resolve both named shapes using the revision's own validated geometry."""
    case.assertNotEqual(one, two, 'A member cannot be its own connection.')
    a, b = case.shape(one), case.shape(two)
    common = a.intersect(b)
    volume = sum(solid.volume for solid in common.solids()) if common is not None else 0.
    # Positive intersection volume proves a zero gap. Only search for the
    # nearest faces when diagnosing a gap or an insufficient overlap.
    if isfinite(volume) and volume > 1.:
        return
    gap = a.distance_to(b)
    case.assertLess(gap, .01, (one, two, 'gap in mm', gap))
    case.fail((one, two, 'expected finite overlap above 1 mm³', volume, 'gap in mm', gap))

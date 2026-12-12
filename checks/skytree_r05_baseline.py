"""Replay the Skytree control used by the historical Tokyo Tower R08–R11 hashes."""
from lib.skytree_detail import component_specs
from lib.skytree_outline import ring_points
from lib.skytree_parameters import r05_parameters


def replay_skytree_r05():
    controls = r05_parameters()
    return controls, component_specs(controls, lambda z: ring_points(controls, z))

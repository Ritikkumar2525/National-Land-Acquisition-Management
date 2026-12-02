import time
from typing import Any
from langgraph.graph import END, START, StateGraph
from app.agent.nodes.n01_upload_fetch import execute_upload_fetch
from app.agent.nodes.n02_parse import execute_parse
from app.agent.nodes.n03_classify import execute_classify
from app.agent.nodes.n04_extract import execute_extract
from app.agent.nodes.n05_self_check import execute_self_check
from app.agent.nodes.n06_investigate import execute_investigate
from app.agent.nodes.n07_compare import execute_compare
from app.agent.nodes.n08_findings import execute_findings
from app.agent.nodes.n09_review_gate import execute_review_gate
from app.agent.nodes.telemetry import run_node_with_telemetry
from app.schemas.state import AgentState


def build_agent_graph(*, persist: bool = True):
    """Build and compile the 9-step LangGraph StateGraph verification pipeline."""
    graph = StateGraph(AgentState)

    def n1(state: AgentState) -> dict[str, Any]:
        return run_node_with_telemetry(
            step_order=1, step_key="upload", run_status="queued", progress=10,
            state=state, fn=execute_upload_fetch, persist=persist,
        )

    def n2(state: AgentState) -> dict[str, Any]:
        return run_node_with_telemetry(
            step_order=2, step_key="parse", run_status="parsing", progress=25,
            state=state, fn=execute_parse, persist=persist,
        )

    def n3(state: AgentState) -> dict[str, Any]:
        return run_node_with_telemetry(
            step_order=3, step_key="classify", run_status="classifying", progress=40,
            state=state, fn=execute_classify, persist=persist,
        )

    def n4(state: AgentState) -> dict[str, Any]:
        return run_node_with_telemetry(
            step_order=4, step_key="extract", run_status="extracting", progress=55,
            state=state, fn=execute_extract, persist=persist,
        )

    def n5(state: AgentState) -> dict[str, Any]:
        return run_node_with_telemetry(
            step_order=5, step_key="self_check", run_status="validating", progress=65,
            state=state, fn=execute_self_check, persist=persist,
        )

    def n6(state: AgentState) -> dict[str, Any]:
        return run_node_with_telemetry(
            step_order=6, step_key="investigate", run_status="investigating", progress=78,
            state=state, fn=execute_investigate, persist=persist,
        )

    def n7(state: AgentState) -> dict[str, Any]:
        return run_node_with_telemetry(
            step_order=7, step_key="compare", run_status="comparing", progress=90,
            state=state, fn=execute_compare, persist=persist,
        )

    def n8(state: AgentState) -> dict[str, Any]:
        return run_node_with_telemetry(
            step_order=8, step_key="findings", run_status="comparing", progress=96,
            state=state, fn=lambda st: execute_findings(st, persist=persist), persist=persist,
        )

    async def n9(state: AgentState) -> dict[str, Any]:
        return await execute_review_gate(state, persist=persist)

    graph.add_node("upload", n1)
    graph.add_node("parse", n2)
    graph.add_node("classify", n3)
    graph.add_node("extract", n4)
    graph.add_node("self_check", n5)
    graph.add_node("investigate", n6)
    graph.add_node("compare", n7)
    graph.add_node("findings", n8)
    graph.add_node("review", n9)

    graph.add_edge(START, "upload")
    graph.add_edge("upload", "parse")
    graph.add_edge("parse", "classify")
    graph.add_edge("classify", "extract")
    graph.add_edge("extract", "self_check")
    graph.add_edge("self_check", "investigate")
    graph.add_edge("investigate", "compare")
    graph.add_edge("compare", "findings")
    graph.add_edge("findings", "review")
    graph.add_edge("review", END)

    return graph.compile()


async def run_agent_pipeline(initial_state: AgentState, *, persist: bool = True) -> AgentState:
    state: AgentState = {
        **initial_state,
        "started_at_ms": initial_state.get("started_at_ms") or int(time.monotonic() * 1000),
    }
    compiled = build_agent_graph(persist=persist)
    result = await compiled.ainvoke(state)
    return result

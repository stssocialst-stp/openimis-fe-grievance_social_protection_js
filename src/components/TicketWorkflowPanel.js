import React, { Component } from 'react';
import { bindActionCreators } from 'redux';
import { connect } from 'react-redux';
import { injectIntl } from 'react-intl';
import {
  Button,
  Checkbox,
  Dialog,
  DialogActions,
  DialogContent,
  DialogTitle,
  FormControlLabel,
  Grid,
  Paper,
} from '@material-ui/core';
import { withStyles, withTheme } from '@material-ui/core/styles';
import {
  Autocomplete,
  formatMessage,
  formatMessageWithValues,
  ProgressOrError,
  PublishedComponent,
  TextInput,
  withModulesManager,
} from '@stssocialst-stp/fe-core';
import {
  admitTicket,
  fetchTicketInvolvedParties,
  fetchTicketPriorities,
  fetchTicketWorkflowRoles,
  rejectTicket,
  resolveTicketByWorkflow,
} from '../actions';
import {
  MODULE_NAME,
  RIGHT_TICKET_ADMIT,
  RIGHT_TICKET_RESOLVE,
  TICKET_STATUSES,
} from '../constants';

/* eslint-disable react/destructuring-assignment */

const isHighPriority = (priority) => !!priority && (
  priority.codigo?.toUpperCase() === 'ALTA'
  || ['alta', 'high'].includes(priority.nome?.toLowerCase())
);

const styles = (theme) => ({
  paper: theme.paper.paper,
  actions: {
    display: 'flex',
    justifyContent: 'flex-end',
    gap: theme.spacing(1),
    padding: theme.spacing(1),
  },
});

class TicketWorkflowPanel extends Component {
  constructor(props) {
    super(props);
    this.state = {
      dialog: null,
      form: {},
    };
  }

  componentDidMount() {
    if (!this.props.ticketWorkflowRoles.length && !this.props.fetchingTicketWorkflowRoles) {
      this.props.fetchTicketWorkflowRoles();
    }
    if (!this.props.ticketPriorities.length && !this.props.fetchingTicketPriorities) {
      this.props.fetchTicketPriorities();
    }
    if (!this.props.ticketInvolvedParties.length && !this.props.fetchingTicketInvolvedParties) {
      this.props.fetchTicketInvolvedParties();
    }
  }

  componentDidUpdate(prevProps) {
    const highPriority = this.getHighPriority();
    if (
      prevProps.ticketPriorities !== this.props.ticketPriorities
      && this.state.dialog === 'admit'
      && this.state.form.involvesChildren
      && highPriority
      && !isHighPriority(this.state.form.priority)
    ) {
      this.updateForm('priority', highPriority);
    }
  }

  getHighPriority = () => this.props.ticketPriorities.find((priority) => (
    isHighPriority(priority)
  ));

  openDialog = (dialog) => {
    const ticket = this.props.edited || {};
    const involvedParties = ticket.involvedParties?.edges
      ? ticket.involvedParties.edges.map((edge) => edge.node)
      : (ticket.involvedParties || []);
    const involvesChildren = !!ticket.involvesChildren;
    this.setState({
      dialog,
      form: {
        priority: involvesChildren ? (this.getHighPriority() || ticket.priority) : ticket.priority,
        functionalArea: ticket.functionalArea || null,
        involvesChildren,
        rejectionReason: '',
        resolutionAgreements: ticket.resolutionAgreements || '',
        involvedPartyIds: involvedParties.map((party) => party.id),
        resolutionDate: ticket.resolutionDate || null,
      },
    });
  };

  closeDialog = () => this.setState({ dialog: null, form: {} });

  updateForm = (field, value) => {
    this.setState((state) => ({
      form: { ...state.form, [field]: value },
    }));
  };

  updateInvolvesChildren = (involvesChildren) => {
    this.setState((state) => ({
      form: {
        ...state.form,
        involvesChildren,
        priority: involvesChildren ? (this.getHighPriority() || state.form.priority) : state.form.priority,
      },
    }));
  };

  canSubmit = () => {
    const { dialog, form } = this.state;
    if (dialog === 'admit') {
      return !!form.priority
        && !!form.functionalArea
        && (!form.involvesChildren || isHighPriority(form.priority));
    }
    if (dialog === 'reject') return !!form.rejectionReason?.trim();
    if (dialog === 'resolve') {
      return !!form.resolutionAgreements?.trim() && !!form.involvedPartyIds?.length;
    }
    return false;
  };

  submit = () => {
    const { dialog, form } = this.state;
    const { edited: ticket, intl } = this.props;
    if (!this.canSubmit() || this.props.submittingMutation) return;

    if (dialog === 'admit') {
      this.props.admitTicket(
        { ...ticket, ...form },
        formatMessageWithValues(intl, MODULE_NAME, 'workflow.admit.mutationLabel', { code: ticket.code }),
      );
    } else if (dialog === 'reject') {
      this.props.rejectTicket(
        { ...ticket, ...form },
        formatMessageWithValues(intl, MODULE_NAME, 'workflow.reject.mutationLabel', { code: ticket.code }),
      );
    } else if (dialog === 'resolve') {
      this.props.resolveTicketByWorkflow(
        { ...ticket, ...form },
        formatMessageWithValues(intl, MODULE_NAME, 'workflow.resolve.mutationLabel', { code: ticket.code }),
      );
    }
    this.closeDialog();
  };

  renderDialogContent() {
    const {
      intl, ticketWorkflowRoles, ticketPriorities, ticketInvolvedParties,
    } = this.props;
    const { dialog, form } = this.state;

    if (dialog === 'admit') {
      return (
        <Grid container spacing={2}>
          <Grid item xs={12}>
            <Autocomplete
              required
              label={formatMessage(intl, MODULE_NAME, 'workflow.priority')}
              options={form.involvesChildren
                ? ticketPriorities.filter((priority) => isHighPriority(priority))
                : ticketPriorities}
              value={form.priority || null}
              getOptionLabel={(option) => option?.nome ?? ''}
              onChange={(option) => this.updateForm('priority', option)}
            />
          </Grid>
          <Grid item xs={12}>
            <Autocomplete
              required
              label={formatMessage(intl, MODULE_NAME, 'workflow.functionalArea')}
              options={ticketWorkflowRoles}
              value={form.functionalArea || null}
              getOptionLabel={(option) => option?.name ?? ''}
              onChange={(option) => this.updateForm('functionalArea', option)}
            />
          </Grid>
          <Grid item xs={12}>
            <FormControlLabel
              control={(
                <Checkbox
                  color="primary"
                  checked={!!form.involvesChildren}
                  onChange={(event) => this.updateInvolvesChildren(event.target.checked)}
                />
              )}
              label={formatMessage(intl, MODULE_NAME, 'workflow.involvesChildren')}
            />
          </Grid>
          {form.involvesChildren && !isHighPriority(form.priority) && (
            <Grid item xs={12}>
              <ProgressOrError error={formatMessage(intl, MODULE_NAME, 'workflow.childrenRequireHighPriority')} />
            </Grid>
          )}
        </Grid>
      );
    }

    if (dialog === 'reject') {
      return (
        <TextInput
          module={MODULE_NAME}
          label="workflow.rejectionReason"
          value={form.rejectionReason || ''}
          onChange={(value) => this.updateForm('rejectionReason', value)}
          required
          multiline
          rows={4}
        />
      );
    }

    if (dialog === 'resolve') {
      const selectedParties = ticketInvolvedParties.filter(
        (party) => (form.involvedPartyIds || []).includes(party.id),
      );
      return (
        <Grid container spacing={2}>
          <Grid item xs={12}>
            <TextInput
              module={MODULE_NAME}
              label="workflow.resolutionAgreements"
              value={form.resolutionAgreements || ''}
              onChange={(value) => this.updateForm('resolutionAgreements', value)}
              required
              multiline
              rows={4}
            />
          </Grid>
          <Grid item xs={12}>
            <Autocomplete
              multiple
              required
              label={formatMessage(intl, MODULE_NAME, 'workflow.involvedParties')}
              options={ticketInvolvedParties}
              value={selectedParties}
              getOptionLabel={(option) => option?.nome ?? ''}
              onChange={(parties) => this.updateForm(
                'involvedPartyIds',
                (parties || []).map((party) => party.id),
              )}
            />
          </Grid>
          <Grid item xs={12}>
            <PublishedComponent
              pubRef="core.DatePicker"
              module={MODULE_NAME}
              label="workflow.resolutionDate"
              value={form.resolutionDate}
              onChange={(value) => this.updateForm('resolutionDate', value)}
            />
          </Grid>
        </Grid>
      );
    }

    return null;
  }

  render() {
    const {
      classes,
      edited: ticket,
      intl,
      rights,
      fetchingTicketWorkflowRoles,
      errorTicketWorkflowRoles,
      fetchingTicketPriorities,
      errorTicketPriorities,
      fetchingTicketInvolvedParties,
      errorTicketInvolvedParties,
      submittingMutation,
    } = this.props;
    const { dialog } = this.state;
    const canAdmit = rights.includes(RIGHT_TICKET_ADMIT)
      && ticket?.status === TICKET_STATUSES.RECEIVED;
    const canResolve = rights.includes(RIGHT_TICKET_RESOLVE)
      && [TICKET_STATUSES.OPEN, TICKET_STATUSES.IN_PROGRESS].includes(ticket?.status);
    const fetchingOptions = fetchingTicketWorkflowRoles
      || fetchingTicketPriorities
      || fetchingTicketInvolvedParties;

    if (!canAdmit && !canResolve) return null;

    return (
      <Paper className={classes.paper}>
        <div className={classes.actions}>
          {canAdmit && (
            <>
              <Button variant="outlined" onClick={() => this.openDialog('reject')}>
                {formatMessage(intl, MODULE_NAME, 'workflow.reject')}
              </Button>
              <Button variant="contained" color="primary" onClick={() => this.openDialog('admit')}>
                {formatMessage(intl, MODULE_NAME, 'workflow.admit')}
              </Button>
            </>
          )}
          {canResolve && (
            <Button variant="contained" color="primary" onClick={() => this.openDialog('resolve')}>
              {formatMessage(intl, MODULE_NAME, 'workflow.resolve')}
            </Button>
          )}
        </div>
        <Dialog open={!!dialog} onClose={this.closeDialog} fullWidth maxWidth="sm">
          <DialogTitle>{formatMessage(intl, MODULE_NAME, `workflow.${dialog}.title`)}</DialogTitle>
          <DialogContent>
            <ProgressOrError progress={fetchingOptions} />
            <ProgressOrError error={errorTicketWorkflowRoles} />
            <ProgressOrError error={errorTicketPriorities} />
            <ProgressOrError error={errorTicketInvolvedParties} />
            {this.renderDialogContent()}
          </DialogContent>
          <DialogActions>
            <Button onClick={this.closeDialog} disabled={submittingMutation}>
              {formatMessage(intl, MODULE_NAME, 'workflow.cancel')}
            </Button>
            <Button
              variant="contained"
              color="primary"
              onClick={this.submit}
              disabled={!this.canSubmit() || submittingMutation || fetchingOptions}
            >
              {formatMessage(intl, MODULE_NAME, 'workflow.confirm')}
            </Button>
          </DialogActions>
        </Dialog>
      </Paper>
    );
  }
}

const mapStateToProps = (state) => ({
  rights: state.core?.user?.i_user?.rights || [],
  ticketWorkflowRoles: state.grievanceSocialProtection.ticketWorkflowRoles || [],
  fetchingTicketWorkflowRoles: state.grievanceSocialProtection.fetchingTicketWorkflowRoles,
  errorTicketWorkflowRoles: state.grievanceSocialProtection.errorTicketWorkflowRoles,
  ticketPriorities: state.grievanceSocialProtection.ticketPriorities || [],
  fetchingTicketPriorities: state.grievanceSocialProtection.fetchingTicketPriorities,
  errorTicketPriorities: state.grievanceSocialProtection.errorTicketPriorities,
  ticketInvolvedParties: state.grievanceSocialProtection.ticketInvolvedParties || [],
  fetchingTicketInvolvedParties: state.grievanceSocialProtection.fetchingTicketInvolvedParties,
  errorTicketInvolvedParties: state.grievanceSocialProtection.errorTicketInvolvedParties,
  submittingMutation: state.grievanceSocialProtection.submittingMutation,
});

const mapDispatchToProps = (dispatch) => bindActionCreators({
  admitTicket,
  fetchTicketInvolvedParties,
  fetchTicketPriorities,
  fetchTicketWorkflowRoles,
  rejectTicket,
  resolveTicketByWorkflow,
}, dispatch);

export default withModulesManager(connect(mapStateToProps, mapDispatchToProps)(
  injectIntl(withTheme(withStyles(styles)(TicketWorkflowPanel))),
));
